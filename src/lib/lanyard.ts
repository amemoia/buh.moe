export const LANYARD_UID = '254204775497859073';

export type DiscordStatus = 'online' | 'idle' | 'dnd' | 'offline' | 'streaming';

export interface LanyardData {
    discord_status: DiscordStatus;
    discord_user: {
        id: string;
        avatar: string | null;
        global_name: string | null;
        username: string;
        avatar_decoration_data: {
            asset: string;
            sku_id: string;
        } | null;
    };
}

export async function fetchLanyardData(): Promise<LanyardData | null> {
    const response = await fetch(`https://api.lanyard.rest/v1/users/${LANYARD_UID}`);
    if (!response.ok) {
        console.error('Lanyard API error:', response.status, response.statusText);
        return null;
    }

    const { data } = await response.json() as { data: LanyardData };
    return data;
}

export function formatDiscordStatus(status: DiscordStatus, variant: 'full' | 'minimal'): string {
    if (variant === 'minimal') {
        if (status === 'offline') return 'Offline';
        if (status === 'dnd' || status === 'online') return 'Currently Online';
        if (status === 'idle') return 'Away...';

        return `Currently ${status.charAt(0).toUpperCase() + status.slice(1)}`;
    }

    return status === 'dnd'
        ? 'Online'
        : status.charAt(0).toUpperCase() + status.slice(1);
}
