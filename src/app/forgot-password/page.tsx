'use client';

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trophy } from "lucide-react";
import Link from "next/link";
import { useAuth, initiatePasswordReset } from "@/firebase";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const auth = useAuth();
  const { toast } = useToast();

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    try {
      await initiatePasswordReset(auth, email);
      setEmailSent(true);
      toast({
        title: "Password Reset Email Sent",
        description: `If an account exists for ${email}, you will receive an email with instructions.`,
      });
    } catch (error: any) {
      let description = "An unexpected error occurred. Please try again.";
      if (error.code === 'auth/invalid-email') {
        description = "The email address is not valid.";
      }
      // For security, don't reveal if a user doesn't exist. The success message handles this.
       toast({
          title: "Password Reset Email Sent",
          description: `If an account exists for ${email}, you will receive an email with instructions.`,
      });
      setEmailSent(true);

    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="w-full min-h-screen flex items-center justify-center py-12 px-4">
      <div className="mx-auto grid w-[380px] gap-6">
        <div className="grid gap-2 text-center">
          <Link href="/" className="flex items-center justify-center space-x-2 mb-4">
            <Trophy className="h-8 w-8 text-primary" />
            <span className="text-2xl font-bold font-headline">Eftourhub</span>
          </Link>
          <h1 className="text-3xl font-bold font-headline">Forgot Password</h1>
          <p className="text-balance text-muted-foreground">
            {emailSent
              ? "Check your inbox for a link to reset your password."
              : "Enter your email and we'll send you a link to reset your password."}
          </p>
        </div>
        {!emailSent ? (
          <form onSubmit={handleResetPassword} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="m@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={isSending}>
              {isSending ? 'Sending...' : 'Send Reset Link'}
            </Button>
          </form>
        ) : null}
        <div className="mt-4 text-center text-sm">
          <Link href="/login" className="underline text-primary flex items-center justify-center">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
