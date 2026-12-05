/** Leases own references; scene cleanup cannot dispose assets still used elsewhere. */
export class AssetPool<T extends {
    dispose: () => void;
}> {
    private entries = new Map<string, {
        value: T;
        owners: number;
    }>();
    private disposed = false;
    get size() { return this.entries.size; }
    acquire(key: string, create: () => T) {
        if (this.disposed)
            throw new Error('AssetPool disposed');
        let entry = this.entries.get(key);
        if (!entry) {
            entry = { value: create(), owners: 0 };
            this.entries.set(key, entry);
        }
        entry.owners++;
        let released = false;
        const owned = entry;
        return { value: entry.value, release: () => {
                if (released)
                    return;
                released = true;
                if (this.entries.get(key) !== owned)
                    return;
                if (--owned.owners === 0) {
                    this.entries.delete(key);
                    owned.value.dispose();
                }
            } };
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        for (const entry of this.entries.values())
            entry.value.dispose();
        this.entries.clear();
    }
}
