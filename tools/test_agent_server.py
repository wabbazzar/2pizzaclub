"""Loopback HTTP checks. Inference is stubbed, retrieval uses the real archive."""
from contextlib import closing
from http.client import HTTPConnection
import json
from threading import Thread
import unittest
from unittest.mock import patch

import agent_server as api

ORIGIN = 'https://test.example:11451'


class PreviewTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = api.Server(ORIGIN, port=0)
        cls.thread = Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.thread.join()
        cls.server.server_close()

    def setUp(self):
        self.infer = self.enterContext(patch.object(api, 'answer', return_value=[]))

    def request(self, body=None, path='/', origin=ORIGIN, kind='application/json'):
        headers = {'Content-Type': kind}
        if origin:
            headers['Origin'] = origin
        if isinstance(body, dict):
            body = json.dumps(body)
        with closing(HTTPConnection(*self.server.server_address, timeout=5)) as client:
            client.request('POST' if body is not None else 'GET', path, body, headers)
            response = client.getresponse()
            self.assertIsNone(response.getheader('Access-Control-Allow-Origin'))
            self.assertEqual(response.getheader('Cache-Control'), 'no-store')
            return response.status, json.load(response)

    def test_routes(self):
        self.assertEqual(self.server.server_address[0], '127.0.0.1')
        for path in ('/', '/ask/'):
            self.assertEqual(self.request(path=path, origin=None), (200, {'ok': True}))
        for body in (None, {'question': 'Zim'}):
            self.assertEqual(self.request(body, '/api/chat')[0], 404)

    def test_origin_and_type(self):
        for origin in (None, 'null', ORIGIN + '.other'):
            self.assertEqual(self.request({'question': 'Zim'}, origin=origin)[0], 403)
        self.assertEqual(self.request({}, kind='text/plain')[0], 415)
        self.infer.assert_not_called()

    def test_bad_inputs(self):
        for body in ('{', '[]', {}, {'question': 1}, {'question': ' '},
                     {'question': 'x'*501}, {'question': 'x', 'events': None},
                     {'question': 'x', 'events': [False]}, {'question': 'x', 'events': ['missing']},
                     {'question': 'x', 'model': 'other'}, {'question': 'x', 'scope': 'captures'}):
            self.assertEqual(self.request(body)[0], 400)
        self.assertEqual(self.request('x'*16385)[0], 413)
        self.infer.assert_not_called()

    def test_filtered_projection(self):
        def select(model, question, rows):
            row = rows[0]
            src = row['sources'][0]
            return [(row['text'], row, None), (src['quote'], row, src)]
        self.infer.side_effect = select
        status, data = self.request({'question': 'Zim', 'events': ['zim-relocation']}, '/ask/')
        self.assertEqual(status, 200)
        model, _, rows = self.infer.call_args.args
        self.assertEqual(model, 'gemma3:12b')
        self.assertEqual([r['path'] for r in rows], ['911/events.json#zim-relocation'])
        source = rows[0]['sources'][0]
        for result, quoted in zip(data['passages'], (False, True), strict=True):
            self.assertEqual(result, dict(text=source['quote'] if quoted else rows[0]['text'],
                                         record='2001-zim-001', event='zim-relocation', quote=quoted,
                                         sources=[dict(label=source['label'], url=source['url'])]))

    def test_ranked_and_empty_scope(self):
        with patch.object(api, 'candidates', side_effect=AssertionError):
            self.assertEqual(self.request({'question': 'Zim', 'events': []}), (200, {'passages': []}))
            self.infer.assert_not_called()
            ids = [e['id'] for e in api.read(api.ROOT / '911/events.json')]
            self.assertEqual(self.request({'question': 'Zim', 'events': ids})[0], 200)
            rows = self.infer.call_args.args[2]
            self.assertTrue(all(r['kind'] == 'event' for r in rows))
            self.assertEqual(rows[0]['id'], '2001-zim-001')

    def test_corpus_and_abstention(self):
        self.assertEqual(self.request({'question': 'Zim'}), (200, {'passages': []}))
        self.assertTrue(any(r['kind'] == 'evidence' for r in self.infer.call_args.args[2]))

    def test_backpressure_and_failure(self):
        body = {'question': 'Zim'}
        with self.server.slot:
            self.assertEqual(self.request(body)[0], 429)
        self.infer.assert_not_called()
        self.infer.side_effect = RuntimeError('private details')
        self.assertEqual(self.request(body), (503, {}))
        self.assertFalse(self.server.slot.locked())


if __name__ == '__main__':
    unittest.main()
