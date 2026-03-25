import { useState } from "react";
import { useLocation } from "wouter";
import { format, isToday, isYesterday, isThisWeek } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Plus, MessageSquare, MoreVertical, Trash2, Edit2, LogOut } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useListConversations, useDeleteConversation, type Conversation } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

interface SidebarProps {
  currentConversationId?: number;
  onNewChat: () => void;
}

export function Sidebar({ currentConversationId, onNewChat }: SidebarProps) {
  const [, setLocation] = useLocation();
  const { data: conversations, isLoading } = useListConversations();
  const deleteMutation = useDeleteConversation();
  const queryClient = useQueryClient();
  const { logout, user } = useAuth();

  const handleDelete = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteMutation.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
    if (currentConversationId === id) {
      setLocation("/");
    }
  };

  const groupConversations = (convos: Conversation[] = []) => {
    const groups: Record<string, Conversation[]> = {
      "Hoje": [],
      "Ontem": [],
      "Esta semana": [],
      "Anteriores": []
    };

    convos.forEach(c => {
      const date = new Date(c.updatedAt);
      if (isToday(date)) groups["Hoje"].push(c);
      else if (isYesterday(date)) groups["Ontem"].push(c);
      else if (isThisWeek(date)) groups["Esta semana"].push(c);
      else groups["Anteriores"].push(c);
    });

    return Object.entries(groups).filter(([_, items]) => items.length > 0);
  };

  const grouped = groupConversations(conversations);

  return (
    <div className="flex flex-col h-full w-full bg-card/40 border-r border-border/50">
      <div className="p-4">
        <Button 
          onClick={onNewChat} 
          className="w-full justify-start gap-2 bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-opacity border-0 h-12 rounded-xl shadow-lg shadow-primary/20 text-white font-medium"
        >
          <Plus className="w-5 h-5" />
          Nova Conversa
        </Button>
      </div>

      <ScrollArea className="flex-1 px-3">
        {isLoading ? (
          <div className="space-y-4 p-2">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-10 bg-muted/50 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : grouped.length === 0 ? (
          <div className="text-center p-4 text-muted-foreground text-sm mt-10">
            Nenhuma conversa ainda.<br/>Comece agora!
          </div>
        ) : (
          <div className="space-y-6 pb-4">
            {grouped.map(([label, items]) => (
              <div key={label} className="space-y-1">
                <h4 className="text-xs font-semibold text-muted-foreground px-2 mb-2 uppercase tracking-wider">
                  {label}
                </h4>
                {items.map((chat) => (
                  <div
                    key={chat.id}
                    onClick={() => setLocation(`/c/${chat.id}`)}
                    className={`
                      group relative flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer
                      transition-all duration-200 ease-out
                      ${currentConversationId === chat.id 
                        ? 'bg-secondary/80 text-foreground shadow-sm' 
                        : 'text-muted-foreground hover:bg-secondary/40 hover:text-foreground'}
                    `}
                  >
                    <MessageSquare className="w-4 h-4 shrink-0 opacity-70" />
                    <span className="flex-1 truncate text-sm font-medium">
                      {chat.title || "Nova Conversa"}
                    </span>
                    
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="w-6 h-6 hover:bg-background/80">
                            <MoreVertical className="w-3 h-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-40 glass-panel border-border/50">
                          <DropdownMenuItem className="gap-2 cursor-pointer">
                            <Edit2 className="w-4 h-4" /> Renomear
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            className="gap-2 text-destructive focus:text-destructive cursor-pointer"
                            onClick={(e) => handleDelete(chat.id, e as any)}
                          >
                            <Trash2 className="w-4 h-4" /> Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      <div className="p-4 mt-auto border-t border-border/50 bg-background/20 backdrop-blur-md">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-primary to-accent flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-md">
            {user?.name?.charAt(0).toUpperCase() || "A"}
          </div>
          <div className="flex-1 truncate">
            <p className="text-sm font-medium text-foreground truncate">{user?.name}</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={() => logout()} className="text-muted-foreground hover:text-destructive shrink-0" title="Sair">
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
