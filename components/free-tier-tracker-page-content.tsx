"use client";

import { useEffect, useState } from "react";
import { Loader2, TrendingUp } from "lucide-react";
import FreeTierTracker from "@/components/free-tier-tracker";
import { calculateFreeTierWarnings, CloudCostResponse, FreeTierStatus } from "@/lib/free-tier-tracker";

export default function FreeTierTrackerPageContent() {
    const [warnings, setWarnings] = useState<FreeTierStatus[]>([]);
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);
    const [lastUpdated, setLastUpdated] = useState<string | null>(null);

    const fetchData = async (forceRefresh = false) => {
        setLoading(true);
        if (forceRefresh) {
            setUpdating(true);
        }

        try {
            const query = forceRefresh ? "?refresh=true" : "";
            const [awsRes, azureRes, gcpRes] = await Promise.all([
                fetch(`/api/aws/cost${query}`).then(r => r.json() as Promise<CloudCostResponse>),
                fetch(`/api/azure/cost${query}`).then(r => r.json() as Promise<CloudCostResponse>),
                fetch(`/api/google/cost${query}`).then(r => r.json() as Promise<CloudCostResponse>),
            ]);

            const dates = [awsRes.lastUpdated, azureRes.lastUpdated, gcpRes.lastUpdated].filter(Boolean) as string[];
            if (dates.length > 0) {
                dates.sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
                setLastUpdated(new Date(dates[0]).toLocaleString());
            }

            setWarnings(calculateFreeTierWarnings({
                aws: awsRes,
                azure: azureRes,
                gcp: gcpRes,
            }));
        } catch (e) {
            console.error("Failed to fetch free tier data", e);
        } finally {
            setLoading(false);
            setUpdating(false);
        }
    };

    useEffect(() => {
        fetchData(false);
    }, []);

    if (loading && warnings.length === 0 && !lastUpdated) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                <span className="ml-2 text-slate-500">無料枠データを読み込んでいます...</span>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <p className="text-sm text-slate-500">
                    {lastUpdated ? `最終更新: ${lastUpdated}` : "データ未取得 (キャッシュなし)"}
                </p>
                <button
                    onClick={() => fetchData(true)}
                    disabled={updating}
                    className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"
                >
                    {updating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <TrendingUp className="w-4 h-4 mr-2" />}
                    {updating ? "更新中..." : "無料枠データを最新にする"}
                </button>
            </div>

            <FreeTierTracker
                warnings={warnings}
                title="無料枠トラッカー"
                description="クラウドごとの無料枠消費状況を一覧で確認できます。ダッシュボードと同じロジックで集計しています。"
            />
        </div>
    );
}
