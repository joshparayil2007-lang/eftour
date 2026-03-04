'use client'

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useCollection, useFirestore, useMemoFirebase } from "@/firebase";
import { collection, doc, query, where, orderBy } from "firebase/firestore";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { Skeleton } from "@/components/ui/skeleton";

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
      name: `Round ${roundNumber}`,
      matches,
    }));
  }, [matches]);

  if (isLoading) {
    return (
       <Card>
        <CardHeader>
          <CardTitle className="font-headline">Tournament Bracket</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-8 overflow-x-auto pb-4">
          {[1,2,3].map(i => (
            <div key={i} className="flex flex-col gap-6 min-w-[280px]">
              <Skeleton className="h-7 w-24 mx-auto" />
              <div className="space-y-4">
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-28 w-full" />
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
            <div key={roundIndex} className="flex flex-col gap-6 min-w-[280px]">
              <h3 className="text-lg font-semibold text-center text-muted-foreground">{round.name}</h3>
              <div className="space-y-4">
                {round.matches.map((match) => (
                  <div key={match.id} className="bg-card border rounded-lg p-3 shadow-sm">
                    <div className="space-y-2">
                       <MatchPlayer
                        player={match.player1}
                        score={match.player1Score}
                        isWinner={match.winner === match.player1?.id}
                       />
                       <MatchPlayer
                        player={match.player2}
                        score={match.player2Score}
                        isWinner={match.winner === match.player2?.id}
                       />
                    </div>
                    {match.player1 && match.player2 && match.status !== 'completed' && (
                      <Button size="sm" variant="secondary" className="w-full mt-3" disabled>Save Score (TBD)</Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function MatchPlayer({ player, score, isWinner }: { player: PlayerInfo, score: number | null | undefined, isWinner: boolean}) {
  const isBye = !player;
  const isTBD = !isBye && !player.name;

  let content;
  if (isBye) {
    content = <span className="font-medium text-muted-foreground">BYE</span>;
  } else if (isTBD) {
     content = <span className="font-medium text-muted-foreground">TBD</span>;
  } else {
     content = (
      <>
        <span className="text-xs text-muted-foreground w-4">{player?.seed}</span>
        <span className={`font-medium ${isWinner ? 'text-primary' : ''}`}>
          {player?.name}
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
        defaultValue={score ?? ''}
        placeholder="-"
        disabled={!!isWinner || isBye}
        readOnly // Temporarily disabled
      />
    </div>
  )
}