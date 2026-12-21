// The archive can import this module without starting a worker or loading a pack.
export class RecordSearch {
    #worker;
    #queue = [];

    cancel() {
        this.#worker?.terminate();
        this.#worker = null;
        for (const task of this.#queue) task.reject(new DOMException('Search cancelled', 'AbortError'));
        this.#queue = [];
    }

    #request(message) {
        if (message.type === 'search' && this.#queue.length) this.cancel();
        if (!this.#worker) {
            const url = new URL('./record-worker.js', import.meta.url);
            const worker = this.#worker = new Worker(url, { type: 'module' });
            worker.onmessage = ({ data }) => {
                if (worker !== this.#worker) return;
                const pending = this.#queue.shift();
                if (this.#queue.length) worker.postMessage(this.#queue[0].message);
                if (data.error) pending.reject(Object.assign(new Error(data.error), { code: data.error }));
                else pending.resolve(data.value);
            };
            worker.onerror = () => {
                if (worker !== this.#worker) return;
                this.#queue[0]?.reject(Object.assign(new Error('Worker failed'), { code: 'unavailable' }));
                this.cancel();
            };
        }
        return new Promise((resolve, reject) => {
            this.#queue.push({ resolve, reject, message });
            if (this.#queue.length === 1) this.#worker.postMessage(message);
        });
    }

    search(query, { forms = false, page = 1 } = {}) {
        return this.#request({ type: 'search', query, forms, page });
    }

    page(page) {
        return this.#request({ type: 'page', page });
    }

    previews(rows) {
        return this.#request({ type: 'previews', rows });
    }

    passage(row, occurrence = 0) {
        return this.#request({ type: 'passage', row, occurrence });
    }
}
