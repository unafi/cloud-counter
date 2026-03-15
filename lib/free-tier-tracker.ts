import { AWS_FREE_TIER_LIMITS, AZURE_FREE_TIER_LIMITS, GCP_FREE_TIER_LIMITS, FreeTierLimit } from "@/lib/free-tier-limits";

export type ServiceUsage = {
    service_name: string;
    region: string;
    cost: string;
    usage: string;
    cost_unit: string;
    usage_unit: string;
};

export type CloudCostResponse = {
    total: number;
    currency: string;
    details: ServiceUsage[];
    message?: string;
    period?: { start: string, end: string };
    lastUpdated?: string;
};

export type FreeTierStatus = {
    service: string;
    provider: "AWS" | "Azure" | "GCP";
    limit: string;
    used: string;
    percentage: number;
    usageUnit: string;
};

export function calculateFreeTierWarnings(costs: {
    aws: CloudCostResponse;
    azure: CloudCostResponse;
    gcp: CloudCostResponse;
}): FreeTierStatus[] {
    const calculatedWarnings: FreeTierStatus[] = [];

    const checkLimits = (
        provider: "AWS" | "Azure" | "GCP",
        items: ServiceUsage[],
        limits: FreeTierLimit[],
    ) => {
        items.forEach(item => {
            const limitDef = limits.find(limit =>
                item.service_name.includes(limit.serviceName) || limit.serviceName.includes(item.service_name)
            );

            if (!limitDef) {
                return;
            }

            const usageVal = parseFloat(item.usage);
            const limitVal = limitDef.limit;
            const percentage = limitVal > 0
                ? Math.min(Math.round((usageVal / limitVal) * 100), 100)
                : 0;

            if (percentage > 0 || usageVal > 0) {
                calculatedWarnings.push({
                    service: item.service_name,
                    provider,
                    limit: `${limitVal.toLocaleString()} ${limitDef.unit}`,
                    used: usageVal.toLocaleString(),
                    percentage,
                    usageUnit: limitDef.unit,
                });
            }
        });
    };

    checkLimits("AWS", costs.aws.details || [], AWS_FREE_TIER_LIMITS);
    checkLimits("Azure", costs.azure.details || [], AZURE_FREE_TIER_LIMITS);
    checkLimits("GCP", costs.gcp.details || [], GCP_FREE_TIER_LIMITS);

    calculatedWarnings.sort((a, b) => b.percentage - a.percentage);
    return calculatedWarnings;
}
