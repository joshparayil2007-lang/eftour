'use client'

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const initialRounds = [
  {
    name: 'Quarter-Finals',
    matches: [
      { id: 1, player1: { name: 'Alice', seed: 1}, player2: { name: 'Heidi', seed: 8}, score1: 2, score2: 1, winner: 'Alice' },
      { id: 2, player1: { name: 'David', seed: 4}, player2: { name: 'Eve', seed: 5}, score1: 0, score2: 3, winner: 'Eve' },
      { id: 3, player1: { name: 'Charlie', seed: 3}, player2: { name: 'Frank', seed: 6}, score1: null, score2: null, winner: null },
      { id: 4, player1: { name: 'Bob', seed: 2}, player2: { name: 'Grace', seed: 7}, score1: null, score2: null, winner: null },
    ]
  },
  {
    name: 'Semi-Finals',
    matches: [
      { id: 5, player1: { name: 'Alice', seed: 1}, player2: { name: 'Eve', seed: 5}, score1: 1, score2: 2, winner: 'Eve' },
      { id: 6, player1: null, player2: null, score1: null, score2: null, winner: null },
    ]
  },
  {
    name: 'Final',
    matches: [
      { id: 7, player1: { name: 'Eve', seed: 5}, player2: null, score1: null, score2: null, winner: null },
    ]
  }
];

export default function BracketPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-headline">Tournament Bracket</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex gap-8 overflow-x-auto pb-4">
          {initialRounds.map((round, roundIndex) => (
            <div key={roundIndex} className="flex flex-col gap-6 min-w-[280px]">
              <h3 className="text-lg font-semibold text-center text-muted-foreground">{round.name}</h3>
              <div className="space-y-4">
                {round.matches.map((match) => (
                  <div key={match.id} className="bg-card border rounded-lg p-3 shadow-sm">
                    <div className="space-y-2">
                       <MatchPlayer
                        player={match.player1}
                        score={match.score1}
                        isWinner={match.winner === match.player1?.name}
                       />
                       <MatchPlayer
                        player={match.player2}
                        score={match.score2}
                        isWinner={match.winner === match.player2?.name}
                       />
                    </div>
                    {match.player1 && match.player2 && !match.winner && (
                      <Button size="sm" variant="secondary" className="w-full mt-3">Save Score</Button>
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

function MatchPlayer({ player, score, isWinner }: { player: { name: string, seed: number } | null, score: number | null, isWinner: boolean}) {
  return (
    <div className="flex justify-between items-center">
      <div className="flex items-center gap-2">
         <span className="text-xs text-muted-foreground w-4">{player?.seed}</span>
         <span className={`font-medium ${isWinner ? 'text-primary' : ''}`}>
            {player?.name || 'TBD'}
          </span>
      </div>
      <Input
        type="number"
        className="w-14 h-8 text-center bg-background"
        defaultValue={score ?? ''}
        placeholder="-"
        disabled={!player}
        readOnly={isWinner || score !== null}
      />
    </div>
  )
}
