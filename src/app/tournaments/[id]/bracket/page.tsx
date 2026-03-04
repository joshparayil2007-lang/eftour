'use client'

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useCollection, useDoc, useFirestore, useMemoFirebase, useUser } from "@/firebase";
import { collection, doc, query, where, orderBy, updateDoc, getDocs } from "firebase/firestore";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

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

export default function BracketPage() {
  const params = useParams();
  const tournamentId = params.id as string;
  const firestore = useFirestore();

  const matchesCollectionRef = useMemoFirebase(
    () => (tournamentId ? collection(firestore, `tournaments/${tournamentId}/matches`) : null),
    [firestore, tournamentId]
  );
  const { data: matches, isLoading } = useCollection<Omit<Match, 'id'>>(
    useMemoFirebase(() => (matchesCollectionRef ? query(matchesCollectionRef, orderBy('roundNumber'), orderBy('matchNumberInRound')) : null), [matchesCollectionRef])
  );

  const playersCollectionRef = useMemoFirebase(
    () => (tournamentId ? collection(firestore, `tournaments/${tournamentId}/players`) : null),
    [firestore, tournamentId]
  );
  const { data: players } = useCollection(playersCollectionRef);
  
  const numRounds = useMemo(() => {
    if (!players || players.length === 0) return 0;
    const bracketSize = Math.pow(2, Math.ceil(Math.log2(players.length)));
    return Math.log2(bracketSize);
  }, [players]);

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

  if (isLoading) {
    return (
       <Card>
        <CardHeader>
          <CardTitle className="font-headline">Tournament Bracket</CardTitle>
        </CardHeader>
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
    )
  }

  if (!matches || matches.length === 0) {
     return (
       <Card>
        <CardHeader>
          <CardTitle className="font-headline">Tournament Bracket</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground h-48 flex items-center justify-center">No bracket has been generated yet. Go to the Players tab to add players and generate matchups.</p>
        </CardContent>
       </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-headline">Tournament Bracket</CardTitle>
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
