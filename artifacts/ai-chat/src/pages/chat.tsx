import { useState, useEffect, useRef } from "react";
import { useRoute, useLocation } from "wouter";
import { Menu, PanelLeftClose } from "lucide-react";

import { useAuth } from "@/hooks/use-auth";
import { Sidebar } from "@/components/chat/sidebar";
import { ChatArea } from "@/components/chat/chat-area";
import { ModelSelector } from "@/components/chat/model-selector";
import { useChatStream } from "@/hooks/use-chat-stream";
import { useCreateConversation, useGetConversation, useListProviders } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";

export default function ChatLayout() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const [, setLocation] = useLocation();
  const [match, params] = useRoute("/c/:id");
  const conversationId = match ? parseInt(params.id, 10) : undefined;

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedProvider, setSelectedProvider] = useState<string>("chatgpt");
  const pendingMessageRef = useRef<string | null>(null);

  const { data: providers } = useListProviders();
  const { data: conversation, isLoading: isConversationLoading } = useGetConversation(conversationId || 0, {
    query: { enabled: !!conversationId }
  });
  const createMutation = useCreateConversation();

  const { messages, isStreaming, sendMessage, stopStream, setMessages } = useChatStream(conversationId);

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) {
      setLocation("/login");
    }
  }, [isAuthenticated, isAuthLoading, setLocation]);

  useEffect(() => {
    if (conversation?.provider) {
      setSelectedProvider(conversation.provider);
    }
  }, [conversation?.provider]);

  useEffect(() => {
    if (conversationId && pendingMessageRef.current) {
      const msg = pendingMessageRef.current;
      pendingMessageRef.current = null;
      sendMessage(msg);
    }
  }, [conversationId, sendMessage]);

  const handleNewChat = () => {
    setLocation("/");
  };

  const handleSendMessage = async (content: string) => {
    if (!conversationId) {
      try {
        const newConvo = await createMutation.mutateAsync({
          data: { provider: selectedProvider, title: content.substring(0, 40) + "..." }
        });
        pendingMessageRef.current = content;
        setLocation(`/c/${newConvo.id}`);
      } catch (e) {
        console.error("Failed to create conversation", e);
      }
    } else {
      sendMessage(content);
    }
  };

  if (isAuthLoading) {
    return <div className="min-h-screen bg-background flex items-center justify-center" />;
  }

  if (!isAuthenticated) return null;

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden selection:bg-primary/30">
      {/* Sidebar (Desktop) */}
      <div 
        className={`
          hidden md:block transition-all duration-300 ease-in-out shrink-0
          ${sidebarOpen ? 'w-72' : 'w-0 opacity-0 overflow-hidden'}
        `}
      >
        <Sidebar currentConversationId={conversationId} onNewChat={handleNewChat} />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Header */}
        <header className="h-16 flex items-center justify-between px-4 border-b border-border/50 bg-background/80 backdrop-blur-md z-30">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground hidden md:flex"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              {sidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
            
            <ModelSelector 
              selectedId={selectedProvider}
              onSelect={setSelectedProvider}
              disabled={!!conversationId} // Can't change provider of existing chat
            />
          </div>
          
          <div className="md:hidden">
            {/* Mobile menu trigger could go here */}
            <span className="font-display font-bold text-primary">Frons AI</span>
          </div>
        </header>

        {/* Chat Area */}
        <main className="flex-1 relative">
          <ChatArea 
            messages={messages}
            isStreaming={isStreaming}
            onSendMessage={handleSendMessage}
            onStopStream={stopStream}
            providerName={providers?.find(p => p.id === selectedProvider)?.name || "AI"}
          />
        </main>
      </div>
    </div>
  );
}
