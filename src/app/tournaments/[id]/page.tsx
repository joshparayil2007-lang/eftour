'use client';

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { List, Trophy, Users, Calendar } from "lucide-react";
import { useParams } from "next/navigation";
import { useFirestore, useDoc, useMemoFirebase, useCollection } from "@/firebase";
import { collection, doc, Timestamp } from "firebase/firestore";
import { format } from 'date-fns';
import { Skeleton } from "@/components/ui/skeleton";

type Tournament = {
  name: string;
  status: string;
  format: string;
  maxParticipants: number;
  startDate: Timestamp;
};

export default function TournamentOverviewPage() {
  const params = useParams();
  const tournamentId = params.id as string;
  const firestore = useFirestore();

  const tournamentRef = useMemoFirebase(
    () => (tournamentId ? doc(firestore, 'tournaments', tournamentId) : null),
    [firestore, tournamentId]
  );
  const { data: tournament, isLoading } = useDoc<Tournament>(tournamentRef);

  const playersCollectionRef = useMemoFirebase(
    () => (tournamentId ? collection(firestore, `tournaments/${tournamentId}/players`) : null),
    [firestore, tournamentId]
  );
  const { data: players } = useCollection(playersCollectionRef);

  const infoCards = isLoading || !tournament ? [
    { id: 'status', title: 'Status', icon: <Trophy className="text-primary"/>, value: <Skeleton className="h-8 w-24" /> },
    { id: 'format', title: 'Format', icon: <List className="text-accent"/>, value: <Skeleton className="h-8 w-32" /> },
    { id: 'players', title: 'Players', icon: <Users className="text-blue-400"/>, value: <Skeleton className="h-8 w-20" /> },
    { id: 'date', title: 'Start Date', icon: <Calendar className="text-orange-400"/>, value: <Skeleton className="h-8 w-36" /> },
  ] : [
    { id: 'status', title: 'Status', icon: <Trophy className="text-primary"/>, value: tournament.status },
    { id: 'format', title: 'Format', icon: <List className="text-accent"/>, value: tournament.format },
    { id: 'players', title: 'Players', icon: <Users className="text-blue-400"/>, value: `${players?.length || 0} / ${tournament.maxParticipants}` },
    { id: 'date', title: 'Start Date', icon: <Calendar className="text-orange-400"/>, value: tournament.startDate ? format(tournament.startDate.toDate(), 'PPP') : 'Not set'},
  ];

  return (
    <div>
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {infoCards.map(card => (
          <InfoCard key={card.id} icon={card.icon} title={card.title} value={card.value} />
        ))}
      </div>

      <Card>
        <CardHeader><CardTitle className="font-headline">Recent Activity</CardTitle></CardHeader>
        <CardContent>
          <p className="text-muted-foreground">No recent activity to show.</p>
        </CardContent>
      </Card>
    </div>
  );
}

const InfoCard = ({ icon, title, value }: { icon: React.ReactNode; title: string; value: string | React.ReactNode; }) => {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        {typeof value === 'string' ? <div className="text-2xl font-bold">{value}</div> : value}
      </CardContent>
    </Card>
  );
};
