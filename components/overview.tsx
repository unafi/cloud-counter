"use client";

import { useEffect, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { TrendingUp, Loader2 } from "lucide-react";
import ResourceInventory from "@/components/resource-inventory";
import { RegionDiscoveryButton } from "@/components/region-discovery-button";
import FreeTierTracker from "@/components/free-tier-tracker";
import { calculateFreeTierWarnings, CloudCostResponse, FreeTierStatus } from "@/lib/free-tier-tracker";

// 簡易通貨レート (プロトタイプ用)
const USD_TO_JPY = 150;

type PieDataItem = {
    name: string;
    value: number;
    color: string;
};

export default function Overview() {
    const [totalCost, setTotalCost] = useState(0);
    const [pieData, setPieData] = useState<PieDataItem[]>([]);
    const [warnings, setWarnings] = useState<FreeTierStatus[]>([]);
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);
    const [lastUpdated, setLastUpdated] = useState<string | null>(null);

    const fetchData = async (forceRefresh = false) => {
        setLoading(true);
        if (forceRefresh) setUpdating(true);

        try {
            const query = forceRefresh ? "?refresh=true" : "";

            // 並行フェッチ
            const [awsRes, azureRes, gcpRes] = await Promise.all([
                fetch(`/api/aws/cost${query}`).then(r => r.json() as Promise<CloudCostResponse & { lastUpdated?: string }>),
                fetch(`/api/azure/cost${query}`).then(r => r.json() as Promise<CloudCostResponse & { lastUpdated?: string }>),
                fetch(`/api/google/cost${query}`).then(r => r.json() as Promise<CloudCostResponse & { lastUpdated?: string }>),
            ]);

            // 最終更新日の取得 (どれか一つでもあれば採用)
            const dates = [awsRes.lastUpdated, azureRes.lastUpdated, gcpRes.lastUpdated].filter(Boolean) as string[];
            if (dates.length > 0) {
                // 最も新しい日時を採用
                dates.sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
                setLastUpdated(new Date(dates[0]).toLocaleString());
            }

            // 1. コスト集計 (JPY換算)
            const awsCost = (awsRes.total || 0) * (awsRes.currency === "USD" ? USD_TO_JPY : 1);
            const azureCost = (azureRes.total || 0) * (azureRes.currency === "USD" ? USD_TO_JPY : 1);
            const gcpCost = (gcpRes.total || 0) * (gcpRes.currency === "USD" ? USD_TO_JPY : 1);

            setTotalCost(Math.round(awsCost + azureCost + gcpCost));

            setPieData([
                { name: "AWS", value: Math.round(awsCost), color: "#FF9900" },
                { name: "Azure", value: Math.round(azureCost), color: "#0078D4" },
                { name: "Google Cloud", value: Math.round(gcpCost), color: "#4285F4" },
            ].filter(d => d.value > 0));

            // 2. 無料枠計算
            setWarnings(calculateFreeTierWarnings({
                aws: awsRes,
                azure: azureRes,
                gcp: gcpRes,
            }));

        } catch (e) {
            console.error("Failed to fetch cloud data", e);
        } finally {
            setLoading(false);
            setUpdating(false);
        }
    };

    useEffect(() => {
        // 初回ロード時はキャッシュのみ取得
        fetchData(false);
    }, []);

    if (loading && !totalCost && !lastUpdated) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                <span className="ml-2 text-slate-500">データを読み込んでいます...</span>
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Header / Actions */}
            <div className="flex justify-between items-center">
                <div>
                    <p className="text-sm text-slate-500">
                        {lastUpdated ? `最終更新: ${lastUpdated}` : "データ未取得 (キャッシュなし)"}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <RegionDiscoveryButton />
                    <button
                        onClick={() => fetchData(true)}
                        disabled={updating}
                        className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors shadow-sm"
                    >
                        {updating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <TrendingUp className="w-4 h-4 mr-2" />}
                        {updating ? "更新中..." : "データを最新にする (課金発生)"}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Total Cost Card */}
                <div className="bg-white rounded-xl p-6 shadow-sm border border-slate-100 relative overflow-hidden group hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <p className="text-sm font-medium text-slate-500">今月の推定利用料 (Total)</p>
                            <h3 className="text-3xl font-bold text-slate-900 mt-1">¥ {totalCost.toLocaleString()}</h3>
                        </div>
                        <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                            <TrendingUp className="w-5 h-5" />
                        </div>
                    </div>
                    <div className="text-sm text-slate-600">
                        <span className="text-green-500 font-medium whitespace-pre-wrap">Real-time Data Ready</span>
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-cyan-400 transform scale-x-0 group-hover:scale-x-100 transition-transform origin-left duration-500"></div>
                </div>

                {/* Breakdown Chart */}
                <div className="md:col-span-2 bg-white rounded-xl p-6 shadow-sm border border-slate-100 flex items-center justify-between">
                    <div className="w-1/2">
                        <h4 className="text-lg font-semibold text-slate-900 mb-2">クラウド別内訳</h4>
                        {pieData.length > 0 ? (
                            <div className="mt-4 space-y-2">
                                {pieData.map((item) => (
                                    <div key={item.name} className="flex items-center justify-between text-sm">
                                        <div className="flex items-center">
                                            <span className="w-3 h-3 rounded-full mr-2" style={{ backgroundColor: item.color }}></span>
                                            {item.name}
                                        </div>
                                        <span className="font-medium">¥{item.value.toLocaleString()}</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-sm text-slate-400 py-4">データがありません (¥0)</p>
                        )}
                    </div>
                    <div className="w-1/2 h-40">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={pieData.length > 0 ? pieData : [{ name: "None", value: 1 }]}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={40}
                                    outerRadius={60}
                                    paddingAngle={5}
                                    dataKey="value"
                                    fill="#eee"
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} stroke="none" />
                                    ))}
                                </Pie>
                                <Tooltip formatter={(value: number) => `¥${value.toLocaleString()}`} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>

            {/* Free Tier Warnings */}
            <FreeTierTracker warnings={warnings} />

            {/* Resource Inventory */}
            <ResourceInventory />
        </div>
    );
}
