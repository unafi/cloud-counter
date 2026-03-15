import DashboardShell from "@/components/dashboard-shell";
import FreeTierTrackerPageContent from "@/components/free-tier-tracker-page-content";

export default function TrackerPage() {
    return (
        <DashboardShell>
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-900">無料枠トラッカー</h1>
                <p className="text-slate-500">
                    主要サービスの無料枠消費状況を専用画面で確認できます。
                </p>
            </div>
            <FreeTierTrackerPageContent />
        </DashboardShell>
    );
}
