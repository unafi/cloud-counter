import fs from "fs";
import path from "path";
import { getConfig } from "./config";

const AZURE_PLACEHOLDERS = new Set([
    "your_subscription_id",
    "your_tenant_id",
    "your_client_id",
    "your_client_secret",
]);

export function getAwsBillingRegion(): string {
    const configured = getConfig("AWS_REGION");
    if (!configured) {
        return "us-east-1";
    }

    const primaryRegion = configured
        .split(",")
        .map(region => region.trim())
        .find(Boolean);

    return primaryRegion || "us-east-1";
}

export function getAzureCredentials() {
    const subscriptionId = getConfig("AZURE_SUBSCRIPTION_ID");
    const tenantId = getConfig("AZURE_TENANT_ID");
    const clientId = getConfig("AZURE_CLIENT_ID");
    const clientSecret = getConfig("AZURE_CLIENT_SECRET");

    const values = [subscriptionId, tenantId, clientId, clientSecret];
    const isConfigured = values.every(value => value && !AZURE_PLACEHOLDERS.has(value));

    return {
        subscriptionId,
        tenantId,
        clientId,
        clientSecret,
        isConfigured,
    };
}

export function getGoogleCredentialsPath(): { keyFilename?: string; isConfigured: boolean } {
    const configuredPath = getConfig("GOOGLE_APPLICATION_CREDENTIALS");
    if (!configuredPath) {
        return { isConfigured: false };
    }

    const keyFilename = path.isAbsolute(configuredPath)
        ? configuredPath
        : path.resolve(process.cwd(), configuredPath);

    if (!fs.existsSync(keyFilename)) {
        return { keyFilename, isConfigured: false };
    }

    return { keyFilename, isConfigured: true };
}
