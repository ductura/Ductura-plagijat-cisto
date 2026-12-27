import hashlib
import http.client
import os
import threading
import unittest
from unittest.mock import patch
import server


class AccessTest(unittest.TestCase):
    def test_scopes(self):
        def digest(key):
            return hashlib.sha256(('Bearer '+key).encode()).hexdigest()
        httpd = server.HTTPServer(('127.0.0.1', 0), server.Service)
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)

        def post(path, key):
            client = http.client.HTTPConnection(*httpd.server_address, timeout=3)
            try:
                client.request('POST', path, '{}', {'Authorization': 'Bearer '+key})
                response = client.getresponse()
                response.read()
                return response.status
            finally:
                client.close()

        with patch.dict(os.environ, {'READ_SHA':digest('first'), 'UPLOAD_SHA':digest('write')}, clear=True), \
             patch.object(server,'read',return_value={}), patch.object(server,'connect'), \
             patch.object(server,'ingest',return_value=['saved']):
            for second in (None, '', digest('second')):
                if second is not None:
                    os.environ['READ_SHA_2'] = second
                for route in ('/v1/count','/v1/changes','/v1/search','/v1/article'):
                    self.assertEqual(post(route,'first'),200)
                    self.assertEqual(post(route,'second'),200 if second else 401)
                    self.assertEqual(post(route,'write'),401)
                    self.assertEqual(post(route,'wrong'),401)
                self.assertEqual(post('/v1/unknown','second'),401)
                for route in ('/v1/upload','/v1/check'):
                    self.assertEqual(post(route,'write'),200)
                    self.assertEqual(post(route,'second'),401)
                    self.assertEqual(post(route,'first'),401)
