'use client';

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarIcon, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useFirestore, useUser } from "@/firebase";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";

export default function CreateTournamentPage() {
  const router = useRouter();
  const firestore = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();

  const [name, setName] = useState('');
  const [formatValue, setFormatValue] = useState('');
  const [maxParticipants, setMaxParticipants] = useState('');
  const [startDate, setStartDate] = useState<Date>();
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      toast({
        variant: "destructive",
        title: "Not Authenticated",
        description: "You must be logged in to create a tournament.",
      });
      return;
    }

    if (!name || !formatValue || !maxParticipants || !startDate) {
      toast({
        variant: "destructive",
        title: "Missing Fields",
        description: "Please fill out all required fields.",
      });
      return;
    }

    setIsCreating(true);
    try {
      const tournamentsCollection = collection(firestore, "tournaments");
      const newTournamentDoc = await addDoc(tournamentsCollection, {
        name,
        format: formatValue,
        maxParticipants: parseInt(maxParticipants, 10),
        startDate,
        status: "Registration Open",
        adminUserId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      toast({
        title: "Tournament Created",
        description: "Your new tournament has been created successfully.",
      });

      router.push(`/tournaments/${newTournamentDoc.id}`);

    } catch (error) {
      console.error("Error creating tournament:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not create the tournament. Please try again.",
      });
    } finally {
      setIsCreating(false);
    }
  };


  return (
    <div className="container py-8">
      <div className="max-w-2xl mx-auto">
        <div className="mb-8">
          <Button asChild variant="ghost" className="-ml-4">
            <Link href="/dashboard">
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to Dashboard
            </Link>
          </Button>
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="font-headline">Create a New Tournament</CardTitle>
            <CardDescription>Fill in the details below to set up your new eFootball tournament.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateTournament} className="grid gap-6">
              <div className="grid gap-2">
                <Label htmlFor="name">Tournament Name</Label>
                <Input id="name" placeholder="e.g., Summer Kickoff 2024" value={name} onChange={e => setName(e.target.value)} required />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="grid gap-2">
                  <Label htmlFor="format">Tournament Format</Label>
                  <Select onValueChange={setFormatValue} value={formatValue} required>
                    <SelectTrigger id="format">
                      <SelectValue placeholder="Select a format" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="single-elimination">Single Elimination</SelectItem>
                      <SelectItem value="group-stage">Group Stage</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                 <div className="grid gap-2">
                  <Label htmlFor="participants">Max Participants</Label>
                  <Input id="participants" type="number" placeholder="e.g., 16" value={maxParticipants} onChange={e => setMaxParticipants(e.target.value)} required min="2" />
                </div>
              </div>
               <div className="grid gap-2">
                <Label htmlFor="start-date">Start Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant={"outline"}
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !startDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {startDate ? format(startDate, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={startDate}
                      onSelect={setStartDate}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <Button type="submit" className="w-full" disabled={isCreating}>
                {isCreating ? "Creating..." : "Create Tournament"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
