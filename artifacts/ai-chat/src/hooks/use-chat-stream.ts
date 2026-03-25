import { useState, useRef, useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  getGetConversationQueryKey,
  type Message,
  type SendMessageRequest 
} from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

export function useChatStream(conversationId: number | undefined) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync with actual DB messages whenever the conversation changes
  useEffect(() => {
    if (!conversationId) {
      setMessages([]);
      return;
    }
    
    const queryKey = getGetConversationQueryKey(conversationId);
    const cachedData = queryClient.getQueryData<any>(queryKey);
    if (cachedData?.messages) {
      setMessages(cachedData.messages);
    }
  }, [conversationId, queryClient]);

  const stopStream = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  }, []);

  const sendMessage = useCallback(async (content: string) => {
    if (!conversationId || !content.trim()) return;

    // Optimistic UI update
    const userMessage: Message = {
      id: Date.now(), // Temp ID
      role: "user",
      content,
      createdAt: new Date().toISOString()
    };

    const tempAssistantMessageId = Date.now() + 1;
    const initialAssistantMessage: Message = {
      id: tempAssistantMessageId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage, initialAssistantMessage]);
    setIsStreaming(true);
    setStreamError(null);

    abortControllerRef.current = new AbortController();

    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content } as SendMessageRequest),
        signal: abortControllerRef.current.signal,
        credentials: "include"
      });

      if (!response.ok) {
        throw new Error(await response.text() || 'Failed to send message');
      }

      if (!response.body) {
        throw new Error('Response body is null');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantContent = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.slice(6);
            if (dataStr === '[DONE]') {
              break;
            }
            try {
              const data = JSON.parse(dataStr);
              if (data.error) {
                setStreamError(data.error);
                toast({
                  variant: "destructive",
                  title: "Erro do provedor",
                  description: data.error
                });
                break;
              }
              if (data.content) {
                assistantContent += data.content;
                setMessages(prev => 
                  prev.map(m => 
                    m.id === tempAssistantMessageId 
                      ? { ...m, content: assistantContent } 
                      : m
                  )
                );
              }
            } catch (e) {
              console.warn("Failed to parse SSE chunk:", dataStr);
            }
          }
        }
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.log('Stream aborted');
      } else {
        console.error("Stream error:", error);
        setStreamError(error.message);
        toast({
          variant: "destructive",
          title: "Erro na resposta",
          description: "Ocorreu um erro ao comunicar com a IA."
        });
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
      // Invalidate query to refetch actual IDs from DB
      queryClient.invalidateQueries({ queryKey: getGetConversationQueryKey(conversationId) });
    }
  }, [conversationId, queryClient, toast]);

  return {
    messages,
    setMessages, // expose to allow initial load from query
    isStreaming,
    streamError,
    sendMessage,
    stopStream
  };
}
