'use client'

import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Wand2, UserPlus, Trash2 } from "lucide-react";
import type { AIMatchupAdvisorInput, AIMatchupAdvisorOutput } from '@/ai/flows/ai-matchup-advisor';
import { aiMatchupAdvisor } from '@/ai/flows/ai-matchup-advisor';
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';

type Player = { id: string; name: string; eloRating?: number; };

const initialPlayers: Player[] = [
  { id: '1', name: 'Alice', eloRating: 1500 },
  { id: '2', name: 'Bob', eloRating: 1450 },
  { id: '3', name: 'Charlie', eloRating: 1600 },
  { id: '4', name: 'David', eloRating: 1550 },
  { id: '5', name: 'Eve', eloRating: 1650 },
  { id: '6', name: 'Frank', eloRating: 1700 },
  { id: '7', name: 'Grace' },
  { id: '8', name: 'Heidi', eloRating: 1400 },
];

export default function PlayersPage() {
  const [players, setPlayers] = useState<Player[]>(initialPlayers);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerElo, setNewPlayerElo] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  const [seededPlayers, setSeededPlayers] = useState<AIMatchupAdvisorOutput['seededPlayers'] | null>(null);
  const [matchups, setMatchups] = useState<AIMatchupAdvisorOutput['initialMatchups'] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleAddPlayer = () => {
    if (newPlayerName.trim() === '') return;
    const newPlayer: Player = {
      id: (players.length + 1).toString(),
      name: newPlayerName.trim(),
    };
    if (newPlayerElo) {
      const elo = parseInt(newPlayerElo, 10);
      if(!isNaN(elo)) newPlayer.eloRating = elo;
    }
    setPlayers([...players, newPlayer]);
    setNewPlayerName('');
    setNewPlayerElo('');
    setIsDialogOpen(false);
  };

  const handleDeletePlayer = (id: string) => {
    setPlayers(players.filter(p => p.id !== id));
  };
  
  const handleGetAdvice = async () => {
    setIsLoading(true);
    setSeededPlayers(null);
    setMatchups(null);
    try {
      const input: AIMatchupAdvisorInput = {
        players: players.map(p => ({
          id: p.id,
          name: p.name,
          ...(p.eloRating && { eloRating: p.eloRating }),
        })),
        tournamentType: "single-elimination",
      };
      const result = await aiMatchupAdvisor(input);
      setSeededPlayers(result.seededPlayers);
      setMatchups(result.initialMatchups);
      toast({
        title: "AI Advice Generated",
        description: "Seeding and matchups have been suggested.",
      });
    } catch (error) {
      console.error(error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to get advice from AI.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-8 items-start">
      <div className="lg:col-span-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="font-headline">Registered Players</CardTitle>
              <CardDescription>Manage the list of players for this tournament.</CardDescription>
            </div>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <UserPlus className="mr-2 h-4 w-4" /> Add Player
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Add New Player</DialogTitle>
                  <DialogDescription>
                    Enter the player's name and optional ELO rating.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="name" className="text-right">Name</Label>
                    <Input id="name" value={newPlayerName} onChange={(e) => setNewPlayerName(e.target.value)} className="col-span-3" />
                  </div>
                  <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="elo" className="text-right">ELO</Label>
                    <Input id="elo" type="number" value={newPlayerElo} onChange={(e) => setNewPlayerElo(e.target.value)} className="col-span-3" placeholder="Optional"/>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" onClick={handleAddPlayer}>Add Player</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>ELO Rating</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {players.map((player) => (
                  <TableRow key={player.id}>
                    <TableCell className="font-medium">{player.name}</TableCell>
                    <TableCell>{player.eloRating || <span className='text-muted-foreground'>N/A</span>}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => handleDeletePlayer(player.id)}>
                        <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <div>
        <Card className="sticky top-24">
          <CardHeader>
            <CardTitle className="font-headline">AI Matchup Advisor</CardTitle>
            <CardDescription>Get AI suggestions for fair seeding and initial matchups.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={handleGetAdvice} disabled={isLoading || players.length < 2} className="w-full">
              <Wand2 className="mr-2 h-4 w-4" /> {isLoading ? 'Generating...' : 'Get Advice'}
            </Button>
            
            <div className='mt-6 space-y-6'>
              {isLoading && (
                <>
                  <div>
                    <h4 className="font-semibold mb-2">Suggested Seeding</h4>
                    <div className="space-y-2">
                      {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2">Initial Matchups</h4>
                    <div className="space-y-2">
                       {[...Array(2)].map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
                    </div>
                  </div>
                </>
              )}

              {seededPlayers && (
                <div>
                  <h4 className="font-semibold mb-2">Suggested Seeding</h4>
                  <div className="space-y-2">
                    {seededPlayers.map(p => (
                      <div key={p.id} className="text-sm p-2 bg-muted/50 rounded-md flex items-center">
                        <span className="font-bold text-primary mr-2 w-6 text-center">{p.seed}.</span>{p.name}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {matchups && (
                <div>
                  <h4 className="font-semibold mb-2">Initial Matchups</h4>
                   <div className="space-y-2">
                    {matchups.map((m, i) => {
                      const player1 = players.find(p => p.id === m.player1Id);
                      const player2 = players.find(p => p.id === m.player2Id);
                      return (
                        <div key={i} className="text-sm p-2 bg-muted/50 rounded-md flex justify-between items-center">
                          <span>{player1?.name}</span>
                          <span className="text-muted-foreground text-xs">vs</span>
                          <span>{player2 ? player2.name : <span className="font-bold text-accent">BYE</span>}</span>
                        </div>
                      )
                    })}
                   </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
