import { useState } from "react";
import { Check, ChevronDown, Sparkles, Bot, BrainCircuit, Search } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useListProviders, type AiProvider } from "@workspace/api-client-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

interface ModelSelectorProps {
  selectedId: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
}

const getProviderIcon = (id: string) => {
  switch (id.toLowerCase()) {
    case 'chatgpt': return <BrainCircuit className="w-5 h-5 text-emerald-400" />;
    case 'claude': return <Bot className="w-5 h-5 text-amber-500" />;
    case 'gemini': return <Sparkles className="w-5 h-5 text-blue-400" />;
    case 'perplexity': return <Search className="w-5 h-5 text-cyan-400" />;
    default: return <Bot className="w-5 h-5 text-primary" />;
  }
};

export function ModelSelector({ selectedId, onSelect, disabled }: ModelSelectorProps) {
  const { data: providers, isLoading } = useListProviders();
  const [open, setOpen] = useState(false);

  const selectedProvider = providers?.find(p => p.id === selectedId) || providers?.[0];

  if (isLoading || !selectedProvider) {
    return (
      <div className="h-10 w-48 bg-secondary/50 rounded-xl animate-pulse" />
    );
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="outline" 
          disabled={disabled}
          className="h-12 px-4 gap-3 bg-secondary/30 border-border/50 hover:bg-secondary/60 hover:border-border transition-all rounded-xl shadow-sm"
        >
          {getProviderIcon(selectedProvider.id)}
          <div className="flex flex-col items-start text-left">
            <span className="text-sm font-semibold leading-none">{selectedProvider.name}</span>
            <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider mt-0.5">Modelo Atual</span>
          </div>
          <ChevronDown className={`w-4 h-4 text-muted-foreground ml-2 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent 
        align="start" 
        className="w-64 glass-panel border-border/50 p-2 rounded-xl"
      >
        {providers?.map((provider) => (
          <DropdownMenuItem
            key={provider.id}
            onSelect={() => provider.available && onSelect(provider.id)}
            disabled={!provider.available}
            className={`
              flex items-center gap-3 p-3 rounded-lg mb-1 last:mb-0 transition-colors
              ${!provider.available ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}
              ${selectedId === provider.id ? 'bg-primary/10 text-primary' : provider.available ? 'hover:bg-secondary/80' : ''}
            `}
          >
            <div className="bg-background p-1.5 rounded-md border border-border/50 shadow-sm">
              {getProviderIcon(provider.id)}
            </div>
            <div className="flex-1 flex flex-col">
              <span className="font-semibold text-sm">{provider.name}</span>
              <span className="text-xs text-muted-foreground line-clamp-1">
                {provider.available ? provider.description : "Chave API não configurada"}
              </span>
            </div>
            {selectedId === provider.id && (
              <Check className="w-4 h-4 text-primary shrink-0" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
