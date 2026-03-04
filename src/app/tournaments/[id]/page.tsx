import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { List, Trophy, Users, Calendar } from "lucide-react";

// Mock data
const tournamentDetails = {
  status: "Ongoing",
  format: "Single Elimination",
  players: 16,
  maxPlayers: 16,
  startDate: "July 20, 2024",
};

export default function TournamentOverviewPage() {
  return (
    <div>
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <InfoCard icon={<Trophy className="text-primary"/>} title="Status" value={tournamentDetails.status} />
        <InfoCard icon={<List className="text-accent"/>} title="Format" value={tournamentDetails.format} />
        <InfoCard icon={<Users className="text-blue-400"/>} title="Players" value={`${tournamentDetails.players} / ${tournamentDetails.maxPlayers}`} />
        <InfoCard icon={<Calendar className="text-orange-400"/>} title="Start Date" value={tournamentDetails.startDate} />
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

const InfoCard = ({ icon, title, value }: { icon: React.ReactNode; title: string; value: string; }) => {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
};
