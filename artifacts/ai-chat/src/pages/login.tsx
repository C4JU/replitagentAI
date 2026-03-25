import { useState } from "react";
import { Bot, Mail, ArrowRight, Loader2 } from "lucide-react";
import { motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { z } from "zod";

const emailSchema = z.string().email("Por favor, insira um email válido.");

export default function Login() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const { login, isLoggingIn } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const validation = emailSchema.safeParse(email);
    if (!validation.success) {
      setError(validation.error.errors[0].message);
      return;
    }

    try {
      await login({ email });
    } catch (err) {
      // Error is handled in the mutation hook (toast)
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center relative overflow-hidden bg-background">
      {/* Abstract Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-primary/10 blur-[120px] rounded-full" />
        <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-accent/10 blur-[120px] rounded-full" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md p-6 sm:p-8 z-10"
      >
        <div className="glass-panel p-8 sm:p-10 rounded-3xl relative">
          <div className="absolute -top-6 left-1/2 -translate-x-1/2">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/30">
              <Bot className="w-6 h-6 text-white" />
            </div>
          </div>

          <div className="text-center mt-6 mb-8">
            <h1 className="text-2xl font-display font-bold text-foreground mb-2">AI Chat Hub</h1>
            <p className="text-muted-foreground text-sm">
              Acesso exclusivo para alunos CADEMI
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium text-foreground ml-1">
                E-mail de Acesso
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="seu.email@exemplo.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError("");
                  }}
                  className={`pl-11 h-14 rounded-xl bg-background/50 border-border focus-visible:ring-primary/50 text-base ${error ? 'border-destructive focus-visible:ring-destructive/50' : ''}`}
                  disabled={isLoggingIn}
                />
              </div>
              {error && (
                <motion.p 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="text-destructive text-xs font-medium ml-1"
                >
                  {error}
                </motion.p>
              )}
            </div>

            <Button 
              type="submit" 
              className="w-full h-14 rounded-xl bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-opacity text-white shadow-lg shadow-primary/25 font-semibold text-base group"
              disabled={isLoggingIn || !email}
            >
              {isLoggingIn ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  Acessar Plataforma
                  <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-8 pt-6 border-t border-border/50 text-center">
            <p className="text-xs text-muted-foreground/60">
              O acesso é liberado automaticamente após a compra do produto na CADEMI.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
