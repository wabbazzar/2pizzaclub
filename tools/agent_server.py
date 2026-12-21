"""Private read-only passage selector for the Tailscale preview."""
import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from threading import Lock

from answer import answer, candidates
from ask import ROOT, ranked, read, reviewed, terms


def event_candidates(question, ids):
    # Filter before ranking. Several events may cite the same evidence record.
    events = read(ROOT / '911/events.json')
    allowed = set(ids)
    selected = [event for event in events if event['id'] in allowed]
    if len(selected) != len(allowed):
        return None
    rows = [row for row in reviewed(ROOT, selected) if row['kind'] == 'event']
    # Put exact matches first, then retain related events for paraphrases while
    # the selector's packet budget allows. Never fall back outside this scope.
    exact = list(ranked(question, rows))
    matched = {row['path'] for row in exact}
    words = terms(question)
    rest = [r for r in rows if r['path'] not in matched]
    rest.sort(key=lambda r: len(words & terms(r['title'] + ' ' + r['text'])), reverse=True)
    return exact + rest


def project(text, row, source):
    return dict(text=text, record=row['id'], quote=source is not None,
                event=row['path'].partition('#')[2] if row['kind'] == 'event' else None,
                sources=[dict(label=s['label'], url=s['url'])
                         for s in ([source] if source else row['sources'])])


class Handler(BaseHTTPRequestHandler):
    timeout = 10

    def log_message(self, *args):
        pass  # No access logs or request data in the journal.

    def reply(self, status, **payload):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path not in ('/', '/ask/'):
            return self.reply(404)
        self.reply(200, ok=True)

    def do_POST(self):
        if self.path not in ('/', '/ask/'):
            return self.reply(404)
        if self.headers.get_all('Origin') != [self.server.origin]:
            return self.reply(403)
        if self.headers.get_content_type() != 'application/json':
            return self.reply(415)
        lengths = self.headers.get_all('Content-Length', [])
        if 'Transfer-Encoding' in self.headers or len(lengths) != 1:
            return self.reply(400)
        try:
            size = int(lengths[0])
            if not 0 < size <= 16384:
                return self.reply(413)
            data = json.loads(self.rfile.read(size).decode('utf-8'))
            if not isinstance(data, dict) or data.keys() - {'question', 'events'}:
                return self.reply(400)
            question = data.get('question')
            if (not isinstance(question, str) or len(question) > 500
                    or not any(c.isalnum() for c in question) or '\x00' in question):
                return self.reply(400)
            question.encode('utf-8')  # Reject unpaired surrogate escapes.
            if 'events' in data and (not isinstance(data['events'], list)
                                     or not all(isinstance(i, str) for i in data['events'])):
                return self.reply(400)
        except (ValueError, RecursionError):
            return self.reply(400)

        if not self.server.slot.acquire(blocking=False):
            return self.reply(429)
        try:
            rows = (event_candidates(question, data['events']) if 'events' in data
                    else candidates(question))
            if rows is None:
                return self.reply(400)
            results = answer('gemma3:12b', question, rows) if rows else []
            passages = [project(*result) for result in results]
        except Exception:
            # Never echo model errors, local paths, or raw archive details.
            return self.reply(503)
        finally:
            self.server.slot.release()
        self.reply(200, passages=passages)


class Server(ThreadingHTTPServer):
    def __init__(self, origin, port=8744):
        self.origin = origin
        self.slot = Lock()
        super().__init__(('127.0.0.1', port), Handler)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--origin', required=True, help='Exact HTTPS origin of the private preview')
    with Server(cli.parse_args().origin) as server:
        server.serve_forever()
