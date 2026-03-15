"use client";

import { AlertCircle } from "lucide-react";
import { FreeTierStatus } from "@/lib/free-tier-tracker";

type FreeTierTrackerProps = {
    warnings: FreeTierStatus[];
    title?: string;
    description?: string;
};

export default function FreeTierTracker({
    warnings,
    title = "無料枠アラート / 使用状況",
    description,
}: FreeTierTrackerProps) {
    return (
        <div>
            <h3 className="text-lg font-semibold text-slate-900 mb-2 flex items-center">
                <AlertCircle className="w-5 h-5 mr-2 text-orange-500" />
                {title}
            </h3>
            {description ? (
                <p className="text-sm text-slate-500 mb-4">{description}</p>
            ) : null}

            {warnings.length === 0 ? (
                <div className="bg-slate-50 rounded-xl p-8 text-center text-slate-500 mb-8">
                    現在、無料枠の対象となる主なサービスの利用は検知されていません。
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                    {warnings.map((warn, i) => (
                        <div
                            key={`${warn.provider}-${warn.service}-${i}`}
                            className={`bg-white rounded-xl p-5 shadow-sm border border-l-4 transition-all ${warn.percentage >= 85 ? "border-l-orange-500" : "border-slate-100"}`}
                        >
                            <div className="flex justify-between items-start mb-3">
                                <div className="flex items-start flex-1 min-w-0">
                                    <span
                                        className={`px-2 py-1 rounded text-xs font-bold mr-2 shrink-0 ${warn.provider === "AWS"
                                            ? "bg-orange-100 text-orange-700"
                                            : warn.provider === "Azure"
                                                ? "bg-blue-100 text-blue-700"
                                                : "bg-green-100 text-green-700"
                                            }`}
                                    >
                                        {warn.provider}
                                    </span>
                                    <h4 className="font-semibold text-slate-900 break-words leading-snug pr-3">
                                        {warn.service}
                                    </h4>
                                </div>
                                {warn.percentage >= 80 ? (
                                    <span className="text-xs font-medium text-orange-600 bg-orange-50 px-2 py-1 rounded-full shrink-0 ml-2">
                                        Limit Near
                                    </span>
                                ) : null}
                            </div>

                            <div className="mb-2 flex justify-between text-sm text-slate-500">
                                <span>{warn.used} / {warn.limit}</span>
                                <span className="font-bold">{warn.percentage}%</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                                <div
                                    className={`h-2 rounded-full transition-all duration-1000 ${warn.percentage >= 90
                                        ? "bg-red-500"
                                        : warn.percentage >= 70
                                            ? "bg-orange-400"
                                            : "bg-blue-400"
                                        }`}
                                    style={{ width: `${Math.min(warn.percentage, 100)}%` }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
