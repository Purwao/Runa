// hooks/useRunaAPI.ts
export function useRunaAPI() {
    // Check if API exists
    if (typeof window === 'undefined') {
        return null;
    }

    const api = (window as any).RunaAPI;
    
    if (!api) {
        console.warn('RunaAPI not available');
        return null;
    }

    return api as {
        calendar: {
            getEvents: () => Promise<any[]>;
            addEvent: (event: any) => Promise<any>;
            updateEvent: (id: number, event: any) => Promise<any>;
            deleteEvent: (id: number) => Promise<any>;
        };
        window: {
            minimize: () => Promise<void>;
            maximize: () => Promise<void>;
            close: () => Promise<void>;
        };
        test?: () => string;
    };
}