export class PreviewCache {
    private values = new Map<string, string>();
    get(key: string) { const value = this.values.get(key); if (value) {
        this.values.delete(key);
        this.values.set(key, value);
    } return value; }
    set(key: string, value: string) { this.values.delete(key); this.values.set(key, value); while (this.values.size > 128)
        this.values.delete(this.values.keys().next().value!); }
    get size() { return this.values.size; }
}
