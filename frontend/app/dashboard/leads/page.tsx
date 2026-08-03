import { LeadIntelligenceGrid } from "@/components/leads/lead-intelligence-grid";
import { AutonomousFollowUpProvider } from "@/lib/autonomous-followup-context";

export default function LeadsPage() {
  return (
    <AutonomousFollowUpProvider>
      <LeadIntelligenceGrid />
    </AutonomousFollowUpProvider>
  );
}
