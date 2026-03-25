import { useState, useRef, useEffect } from "react";
import { Send, Loader2, SquareSquare } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { motion, AnimatePresence } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Message } from "@workspace/api-client-react";

interface ChatAreaProps {
  messages: Message[];
  isStreaming: boolean;
  onSendMessage: (content: string) => void;
  onStopStream: () => void;
  providerName: string;
}

export function ChatArea({ messages, isStreaming, onSendMessage, onStopStream, providerName }: ChatAreaProps) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      const scrollElement = scrollRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollElement) {
        scrollElement.scrollTop = scrollElement.scrollHeight;
      }
    }
  }, [messages, isStreaming]);

  const handleSend = () => {
    if (!input.trim() || isStreaming) return;
    onSendMessage(input);
    setInput("");
    
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    // Auto-resize textarea
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 200)}px`;
  };

  return (
    <div className="flex flex-col h-full w-full bg-background relative overflow-hidden">
      {/* Decorative background gradients */}
      <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
      
      {messages.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center z-10">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="w-24 h-24 mb-6 rounded-3xl bg-gradient-to-tr from-primary/20 to-accent/20 flex items-center justify-center border border-border/50 shadow-2xl shadow-primary/10"
          >
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-primary to-accent animate-pulse" />
          </motion.div>
          <motion.h2 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.4 }}
            className="text-3xl font-display font-bold text-foreground mb-3"
          >
            Como posso ajudar hoje?
          </motion.h2>
          <motion.p 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.4 }}
            className="text-muted-foreground max-w-md"
          >
            Você está usando o modelo <span className="text-primary font-medium">{providerName}</span>. 
            Faça uma pergunta ou dê uma instrução para começar.
          </motion.p>
        </div>
      ) : (
        <ScrollArea ref={scrollRef} className="flex-1 px-4 md:px-8 z-10">
          <div className="max-w-4xl mx-auto py-8 space-y-8">
            <AnimatePresence initial={false}>
              {messages.map((message, index) => (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div 
                    className={`
                      max-w-[85%] md:max-w-[75%] rounded-2xl p-5 shadow-sm
                      ${message.role === 'user' 
                        ? 'bg-gradient-to-br from-primary to-accent text-primary-foreground rounded-tr-sm' 
                        : 'bg-card border border-border/50 text-foreground rounded-tl-sm shadow-black/5'}
                    `}
                  >
                    {message.role === 'user' ? (
                      <div className="whitespace-pre-wrap leading-relaxed">{message.content}</div>
                    ) : (
                      <div className="prose prose-invert max-w-none">
                        {message.content ? (
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {message.content}
                          </ReactMarkdown>
                        ) : (
                          <div className="flex items-center gap-2 text-muted-foreground h-6">
                            <span className="w-2 h-2 rounded-full bg-primary animate-bounce" />
                            <span className="w-2 h-2 rounded-full bg-primary animate-bounce delay-150" />
                            <span className="w-2 h-2 rounded-full bg-primary animate-bounce delay-300" />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </ScrollArea>
      )}

      {/* Input Area */}
      <div className="p-4 md:p-6 bg-gradient-to-t from-background via-background to-transparent pt-12 z-20">
        <div className="max-w-4xl mx-auto relative">
          <div className="relative glass-panel rounded-2xl focus-within:ring-2 ring-primary/50 transition-shadow">
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              placeholder="Digite sua mensagem..."
              className="min-h-[60px] max-h-[200px] w-full resize-none border-0 bg-transparent py-4 pl-4 pr-14 focus-visible:ring-0 text-base"
              disabled={isStreaming}
            />
            <div className="absolute right-2 bottom-2">
              {isStreaming ? (
                <Button 
                  size="icon" 
                  variant="destructive" 
                  onClick={onStopStream}
                  className="h-10 w-10 rounded-xl shadow-lg"
                  title="Parar resposta"
                >
                  <SquareSquare className="w-4 h-4 fill-current" />
                </Button>
              ) : (
                <Button 
                  size="icon" 
                  onClick={handleSend}
                  disabled={!input.trim()}
                  className="h-10 w-10 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/25 transition-all"
                >
                  <Send className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
          <div className="text-center mt-3 text-xs font-medium text-muted-foreground/60">
            A IA pode cometer erros. Considere verificar informações importantes.
          </div>
        </div>
      </div>
    </div>
  );
}
