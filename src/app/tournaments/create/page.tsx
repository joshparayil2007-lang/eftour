'use client';

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useUser } from "@/firebase";
import { createTournament } from "@/lib/actions";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

const knockoutPlayerCounts = [2, 4, 8, 16, 32, 64];

const formSchema = z.object({
  name: z.string().min(3, {
    message: "Tournament name must be at least 3 characters.",
  }),
  type: z.enum(["knockout", "league"], {
    required_error: "You need to select a tournament type.",
  }),
  numberOfPlayers: z.coerce.number({
    required_error: "You need to select the number of players.",
  }),
});

export default function CreateTournamentPage() {
  const { user } = useUser();
  const { toast } = useToast();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
    },
  });

  const tournamentType = form.watch("type");

  function onSubmit(values: z.infer<typeof formSchema>) {
    if (!user) {
      toast({
        variant: "destructive",
        title: "Not Authenticated",
        description: "You must be logged in to create a tournament.",
      });
      return;
    }

    startTransition(async () => {
      const result = await createTournament(values, user.uid);
      if (result.success && result.tournamentId) {
        toast({
          title: "Tournament Created!",
          description: "Your new tournament has been created successfully.",
        });
        router.push(`/tournaments/${result.tournamentId}`);
      } else {
        toast({
          variant: "destructive",
          title: "Error",
          description: result.error || "An unknown error occurred.",
        });
      }
    });
  }

  return (
    <div className="container py-12">
       <div className="mb-8">
        <Button asChild variant="ghost">
          <Link href="/tournaments">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Tournaments
          </Link>
        </Button>
      </div>
      <Card className="max-w-2xl mx-auto">
        <CardHeader>
          <CardTitle className="text-3xl font-bold font-headline">Create a New Tournament</CardTitle>
          <CardDescription>Fill out the details below to get started.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tournament Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Weekend Champions Cup" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tournament Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a format" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="knockout">Knockout</SelectItem>
                        <SelectItem value="league">League</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {tournamentType === 'knockout' && (
                <FormField
                  control={form.control}
                  name="numberOfPlayers"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Number of Players</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={String(field.value)}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select the number of players" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {knockoutPlayerCounts.map(count => (
                            <SelectItem key={count} value={String(count)}>{count} players</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        For knockout, the number of players must be a power of 2.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
               {tournamentType === 'league' && (
                <FormField
                  control={form.control}
                  name="numberOfPlayers"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Number of Players</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="e.g., 10"
                          {...field}
                          value={field.value ?? ''}
                          min="2"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <Button type="submit" disabled={isPending}>
                {isPending ? "Creating..." : "Create Tournament"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
