'use client'

import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Wand2, UserPlus, Trash2, CheckCircle, GitMerge } from "lucide-react";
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
import { useCollection, useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { collection, addDoc, doc, deleteDoc, writeBatch, DocumentReference, updateDoc, getDocs, query, where, orderBy } from 'firebase/firestore';

type Player = { id: string; name: string; eloRating?: number; seed?: number; };

type PlayerInfo = {
  id: string;
  name: string;
  seed: number;
} | null;

type Match = {
  id: string;
  roundNumber: number;
  matchNumberInRound: number;
  player1: PlayerInfo;
  player2: PlayerInfo;
  player1Score?: number;
  player2Score?: number;
  status: 'scheduled' | 'in-progress' | 'completed';
  winner?: string | null;
  tournamentAdminUserId: string;
}

export default function PlayersPage() {
  const params = useParams();
  const tournamentId = params.id as string;
  const firestore = useFirestore();
  const { user } = useUser();
  
  const playersCollectionRef = useMemoFirebase(
    () => (tournamentId ? collection(firestore, `tournaments/${tournamentId}/players`) : null),
    [firestore, tournamentId]
  );
  const { data: players, isLoading: isLoadingPlayers } = useCollection<Omit<Player, 'id'>>(playersCollectionRef);

  const tournamentRef = useMemoFirebase(
    () => (tournamentId ? doc(firestore, "tournaments", tournamentId) : null),
    [firestore, tournamentId]
  );
  const { data: tournament } = useDoc<{ adminUserId: string, format: string, maxParticipants: number }>(tournamentRef);

  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerElo, setNewPlayerElo] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  const [advice, setAdvice] = useState<AIMatchupAdvisorOutput | null>(null);
  const [isLoadingAdvice, setIsLoadingAdvice] = useState(false);
  const [isSavingBracket, setIsSavingBracket] = useState(false);
  const { toast } = useToast();

  const isFull = tournament && players && players.length >= tournament.maxParticipants;
  
  const matchesCollectionRef = useMemoFirebase(
    () => (tournamentId ? collection(firestore, `tournaments/${tournamentId}/matches`) : null),
    [firestore, tournamentId]
  );
  const { data: matches, isLoading: isLoadingMatches } = useCollection<Omit<Match, 'id'>>(
    useMemoFirebase(() => (matchesCollectionRef ? query(matchesCollectionRef, orderBy('roundNumber'), orderBy('matchNumberInRound')) : null), [matchesCollectionRef])
  );

  const numRounds = useMemo(() => {
    if (!players) return 0;
    const numPlayers = advice?.seededPlayers.length || players.length;
    if (numPlayers === 0) return 0;
    const bracketSize = Math.pow(2, Math.ceil(Math.log2(numPlayers)));
    return Math.log2(bracketSize);
  }, [players, advice]);

  const rounds = useMemo(() => {
    if (!matches) return [];
    const groupedByRound: { [key: number]: Match[] } = {};
    matches.forEach(match => {
      if (!groupedByRound[match.roundNumber]) {
        groupedByRound[match.roundNumber] = [];
      }
      groupedByRound[match.roundNumber].push(match);
    });
    return Object.entries(groupedByRound).map(([roundNumber, matches]) => ({
      name: parseInt(roundNumber) === numRounds ? 'Final' : `Round ${roundNumber}`,
      matches,
    }));
  }, [matches, numRounds]);


  const handleAddPlayer = async () => {
    if (newPlayerName.trim() === '' || !playersCollectionRef || !user) return;
    
    const newPlayer: Omit<Player, 'id' | 'seed'> & { adminUserId: string } = {
      name: newPlayerName.trim(),
      adminUserId: user.uid,
    };
    if (newPlayerElo) {
      const elo = parseInt(newPlayerElo, 10);
      if(!isNaN(elo)) newPlayer.eloRating = elo;
    }

    try {
      await addDoc(playersCollectionRef, newPlayer);
      setNewPlayerName('');
      setNewPlayerElo('');
      setIsDialogOpen(false);
      toast({
        title: "Player Added",
        description: `${newPlayer.name} has been added to the tournament.`,
      });
    } catch (error) {
      console.error("Error adding player:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not add the player. Please try again.",
      });
    }
  };

  const handleDeletePlayer = async (id: string) => {
    if (!tournamentId) return;
    try {
      const playerDocRef = doc(firestore, `tournaments/${tournamentId}/players`, id);
      await deleteDoc(playerDocRef);
      toast({
        title: "Player Removed",
        description: "The player has been removed from the tournament.",
      });
    } catch (error) {
      console.error("Error deleting player:", error);
       toast({
        variant: "destructive",
        title: "Error",
        description: "Could not remove the player. Please try again.",
      });
    }
  };
  
  const handleGetAdvice = async () => {
    if (!players || players.length < 2) {
      toast({
        variant: "destructive",
        title: "Not enough players",
        description: "You need at least 2 players to get advice.",
      });
      return;
    }
    setIsLoadingAdvice(true);
    setAdvice(null);
    try {
      const input: AIMatchupAdvisorInput = {
        players: players.map(p => ({
          id: p.id,
          name: p.name,
          ...(p.eloRating && { eloRating: p.eloRating }),
        })),
        tournamentType: tournament?.format === 'league' ? 'league' : 'single-elimination',
      };
      const result = await aiMatchupAdvisor(input);
      setAdvice(result);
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
      setIsLoadingAdvice(false);
    }
  };

  const handleConfirmBracket = async () => {
    if (!advice || !players || !tournamentId || !user) return;
    if (tournament?.format !== 'single-elimination') {
      toast({ variant: "destructive", title: "Not Supported", description: "Automated bracket generation is only for single elimination tournaments for now." });
      return;
    }

    setIsSavingBracket(true);
    try {
      const batch = writeBatch(firestore);
      const playersCollection = collection(firestore, `tournaments/${tournamentId}/players`);
      const matchesCollection = collection(firestore, `tournaments/${tournamentId}/matches`);

      advice.seededPlayers.forEach(seededPlayer => {
        const playerDocRef = doc(playersCollection, seededPlayer.id);
        batch.update(playerDocRef, { seed: seededPlayer.seed });
      });

      const numPlayers = advice.seededPlayers.length;
      const bracketSize = Math.pow(2, Math.ceil(Math.log2(numPlayers)));
      const numRounds = Math.log2(bracketSize);

      const allMatchRefs: { [round: number]: { [matchNum: number]: DocumentReference } } = {};

      for (let round = 1; round <= numRounds; round++) {
        allMatchRefs[round] = {};
        const matchesInRound = bracketSize / Math.pow(2, round);
        for (let matchNum = 1; matchNum <= matchesInRound; matchNum++) {
          const matchDocRef = doc(matchesCollection);
          allMatchRefs[round][matchNum] = matchDocRef;
          
          batch.set(matchDocRef, {
            roundNumber: round,
            matchNumberInRound: matchNum,
            player1: null,
            player2: null,
            status: 'scheduled',
            winner: null,
            tournamentAdminUserId: user.uid,
          });
        }
      }

      advice.initialMatchups.forEach((matchup, index) => {
        const matchNumber = index + 1;
        const round1MatchRef = allMatchRefs[1][matchNumber];

        const player1 = players.find(p => p.id === matchup.player1Id);
        const player1Seed = advice.seededPlayers.find(p => p.id === matchup.player1Id)?.seed;

        const player2 = matchup.player2Id ? players.find(p => p.id === matchup.player2Id) : null;
        const player2Seed = matchup.player2Id ? advice.seededPlayers.find(p => p.id === matchup.player2Id)?.seed : undefined;
        
        const isBye = !player2;

        batch.update(round1MatchRef, {
          player1: player1 ? { id: player1.id, name: player1.name, seed: player1Seed } : null,
          player2: player2 ? { id: player2.id, name: player2.name, seed: player2Seed } : null,
          status: isBye ? 'completed' : 'scheduled',
          winner: isBye ? player1?.id : null,
        });

        if (isBye && player1 && numRounds > 1) {
          const nextMatchNumber = Math.ceil(matchNumber / 2);
          const nextMatchRef = allMatchRefs[2][nextMatchNumber];
          const winnerAsPlayerInfo = { id: player1.id, name: player1.name, seed: player1Seed };
          const updateField = matchNumber % 2 !== 0 ? 'player1' : 'player2';
          batch.update(nextMatchRef, { [updateField]: winnerAsPlayerInfo });
        }
      });

      await batch.commit();

      toast({
        title: "Bracket Generated",
        description: "The tournament bracket is ready.",
      });

    } catch (error) {
       console.error("Error generating bracket:", error);
       toast({
        variant: "destructive",
        title: "Error",
        description: "Could not generate the bracket. Please try again.",
      });
    } finally {
      setIsSavingBracket(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="font-headline">Registered Players</CardTitle>
                <CardDescription>
                  {tournament && players
                    ? `${players.length} of ${tournament.maxParticipants} players added.`
                    : 'Manage the list of players for this tournament.'}
                </CardDescription>
              </div>
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button disabled={!!isFull}>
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
                    <TableHead>Seed</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>ELO Rating</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoadingPlayers ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-24 text-center">
                        Loading players...
                      </TableCell>
                    </TableRow>
                  ) : players && players.length > 0 ? (
                    players.sort((a, b) => (a.seed || 999) - (b.seed || 999)).map((player) => (
                      <TableRow key={player.id}>
                        <TableCell className="font-bold w-12">{player.seed || '-'}</TableCell>
                        <TableCell className="font-medium">{player.name}</TableCell>
                        <TableCell>{player.eloRating || <span className='text-muted-foreground'>N/A</span>}</TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={() => handleDeletePlayer(player.id)}>
                            <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center h-24 text-muted-foreground">
                        No players added yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              {isFull && !matches?.length && (
                <div className="text-center text-muted-foreground pt-4 text-sm">
                    All player slots are filled. You can now generate the fixtures.
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {isFull && !matches?.length ? (
          <div>
            <Card className="sticky top-24">
              <CardHeader>
                <CardTitle className="font-headline">Generate Fixtures</CardTitle>
                <CardDescription>Use AI to suggest fair seeding and initial matchups, then generate the bracket.</CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={handleGetAdvice} disabled={isLoadingAdvice || isSavingBracket} className="w-full">
                  <Wand2 className="mr-2 h-4 w-4" /> {isLoadingAdvice ? 'Generating...' : 'Generate Fixtures with AI'}
                </Button>
                
                <div className='mt-6 space-y-6'>
                  {isLoadingAdvice && (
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

                  {advice && (
                    <>
                      <div>
                        <h4 className="font-semibold mb-2">Suggested Seeding</h4>
                        <div className="space-y-2">
                          {advice.seededPlayers.map(p => (
                            <div key={p.id} className="text-sm p-2 bg-muted/50 rounded-md flex items-center">
                              <span className="font-bold text-primary mr-2 w-6 text-center">{p.seed}.</span>{p.name}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h4 className="font-semibold mb-2">Initial Matchups</h4>
                        <div className="space-y-2">
                          {advice.initialMatchups.map((m, i) => {
                            const player1 = players?.find(p => p.id === m.player1Id);
                            const player2 = players?.find(p => p.id === m.player2Id);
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
                      <Button onClick={handleConfirmBracket} disabled={isSavingBracket} className="w-full mt-4">
                        <CheckCircle className="mr-2 h-4 w-4" />
                        {isSavingBracket ? 'Saving...' : 'Confirm and Create Bracket'}
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>

      {matches && matches.length > 0 && (
          <Card>
              <CardHeader>
                  <CardTitle className="font-headline flex items-center">
                      <GitMerge className="mr-2 h-6 w-6"/>
                      Matches
                  </CardTitle>
              </CardHeader>
              <CardContent>
                  <div className="flex gap-8 overflow-x-auto pb-4">
                  {rounds.map((round, roundIndex) => (
                      <div key={roundIndex} className="flex flex-col gap-6 min-w-[300px]">
                          <h3 className="text-lg font-semibold text-center text-muted-foreground">{round.name}</h3>
                          <div className="space-y-4">
                              {round.matches.map((match) => (
                              <MatchCard key={match.id} match={match} tournamentId={tournamentId} numRounds={numRounds} />
                              ))}
                          </div>
                      </div>
                  ))}
                  </div>
              </CardContent>
          </Card>
      )}

      {isLoadingMatches && players && players.length >= (tournament?.maxParticipants || 0) && (
            <Card>
              <CardHeader><CardTitle className="font-headline">Matches</CardTitle></CardHeader>
              <CardContent className="flex gap-8 overflow-x-auto pb-4">
              {[1,2,3].map(i => (
                  <div key={i} className="flex flex-col gap-6 min-w-[300px]">
                  <Skeleton className="h-7 w-24 mx-auto" />
                  <div className="space-y-4">
                      <Skeleton className="h-32 w-full" />
                      <Skeleton className="h-32 w-full" />
                  </div>
                  </div>
              ))}
              </CardContent>
          </Card>
      )}
    </div>
  );
}


function MatchCard({ match, tournamentId, numRounds }: { match: Match; tournamentId: string; numRounds: number; }) {
  const firestore = useFirestore();
  const { toast } = useToast();
  const { user } = useUser();

  const [p1Score, setP1Score] = useState(match.player1Score?.toString() ?? '');
  const [p2Score, setP2Score] = useState(match.player2Score?.toString() ?? '');
  const [isSaving, setIsSaving] = useState(false);

  const isAdmin = user?.uid === match.tournamentAdminUserId;
  const isCompleted = match.status === 'completed';
  const isReady = !!match.player1 && !!match.player2;

  const handleSaveScore = async () => {
    if (!isReady) {
      toast({ variant: 'destructive', title: 'Cannot save score', description: 'Both players must be decided.' });
      return;
    }
    
    const score1 = parseInt(p1Score, 10);
    const score2 = parseInt(p2Score, 10);

    if (isNaN(score1) || isNaN(score2)) {
      toast({ variant: 'destructive', title: 'Invalid Score', description: 'Scores must be valid numbers.' });
      return;
    }
    
    if (score1 === score2) {
      toast({ variant: 'destructive', title: 'No Draws Allowed', description: 'One player must have a higher score.' });
      return;
    }

    setIsSaving(true);
    
    try {
      const winner = score1 > score2 ? match.player1 : match.player2;
      
      // 1. Update current match
      const matchRef = doc(firestore, `tournaments/${tournamentId}/matches`, match.id);
      await updateDoc(matchRef, {
        player1Score: score1,
        player2Score: score2,
        status: 'completed',
        winner: winner?.id,
      });

      // 2. Advance winner to next round, if it's not the final
      if (match.roundNumber < numRounds) {
        const nextRoundNumber = match.roundNumber + 1;
        const nextMatchNumberInRound = Math.ceil(match.matchNumberInRound / 2);

        const matchesCollectionRef = collection(firestore, `tournaments/${tournamentId}/matches`);
        const q = query(matchesCollectionRef, 
          where('roundNumber', '==', nextRoundNumber), 
          where('matchNumberInRound', '==', nextMatchNumberInRound)
        );

        const querySnapshot = await getDocs(q);

        if (!querySnapshot.empty) {
          const nextMatchDoc = querySnapshot.docs[0];
          const nextMatchRef = nextMatchDoc.ref;
          
          const updateField = match.matchNumberInRound % 2 !== 0 ? 'player1' : 'player2';
          await updateDoc(nextMatchRef, { [updateField]: winner });
        }
      }

      toast({ title: 'Score Saved', description: `${winner?.name} advances to the next round.` });

    } catch (error) {
      console.error("Error saving score:", error);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not save the score.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-card border rounded-lg p-3 shadow-sm">
      <div className="space-y-2">
         <MatchPlayerLineup
          player={match.player1}
          score={p1Score}
          onScoreChange={setP1Score}
          isWinner={match.winner === match.player1?.id}
          isCompleted={isCompleted}
          isAdmin={isAdmin}
         />
         <MatchPlayerLineup
          player={match.player2}
          score={p2Score}
          onScoreChange={setP2Score}
          isWinner={match.winner === match.player2?.id}
          isCompleted={isCompleted}
          isAdmin={isAdmin}
         />
      </div>
      {isAdmin && isReady && !isCompleted && (
        <Button size="sm" variant="secondary" className="w-full mt-3" disabled={isSaving} onClick={handleSaveScore}>
          {isSaving ? 'Saving...' : 'Save Score'}
        </Button>
      )}
    </div>
  );
}

function MatchPlayerLineup({ player, score, onScoreChange, isWinner, isCompleted, isAdmin }: { player: PlayerInfo, score: string, onScoreChange: (val: string) => void, isWinner: boolean, isCompleted: boolean, isAdmin: boolean }) {
  const isBye = !player && isCompleted;
  const isTBD = !player && !isCompleted;
  let content;

  if (isBye) {
    content = <span className="font-medium text-muted-foreground">BYE</span>;
  } else if (isTBD) {
     content = <span className="font-medium text-muted-foreground">TBD</span>;
  } else if (player) {
     content = (
      <>
        <span className="text-xs text-muted-foreground w-4">{player.seed}</span>
        <span className={`font-medium ${isWinner ? 'text-primary' : ''}`}>
          {player.name}
        </span>
      </>
    );
  }

  return (
    <div className="flex justify-between items-center">
      <div className="flex items-center gap-2">
         {content}
      </div>
       <Input
        type="number"
        className="w-14 h-8 text-center bg-background"
        value={score}
        onChange={(e) => onScoreChange(e.target.value)}
        placeholder="-"
        disabled={!isAdmin || isCompleted || isTBD || isBye}
      />
    </div>
  )
}
