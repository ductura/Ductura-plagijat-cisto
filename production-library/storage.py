"""Private Neon S3 client. Object keys are literal, relative to kd-search."""
from datetime import datetime, timezone
from hashlib import sha256
import hmac
import os
from urllib.error import HTTPError
from urllib.parse import quote
from urllib.request import build_opener, HTTPRedirectHandler, Request

_HOST = 'br-green-wave-bhnw4yyr.storage.c-10.eu-central-1.aws.neon.tech'
_REGION = 'eu-central-1'
_BUCKET = 'kd-search'


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


_opener = build_opener(_NoRedirect)


def _request(key, data=None, start=None, end=None):
    if (not isinstance(key, str) or any(p in ('', '.', '..') for p in key.split('/'))
            or '\\' in key or any(ord(c) < 32 or ord(c) == 127 for c in key)):
        raise ValueError('Unsafe object key')
    if data is not None and not key.startswith('web-v1/'):
        raise ValueError('Writes restricted to web-v1/')
    path = '/' + _BUCKET + '/' + quote(key, safe='/')
    method = 'GET' if data is None else 'PUT'
    timestamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')
    digest = sha256(data or b'').hexdigest()
    headers = {'host': _HOST, 'x-amz-content-sha256': digest, 'x-amz-date': timestamp}
    if start is not None or end is not None:
        start = 0 if start is None else start
        if type(start) is not int or start < 0 or (end is not None and (type(end) is not int or end < start)):
            raise ValueError('Invalid byte range')
        headers['range'] = f"bytes={start}-" + (str(end) if end is not None else '')
    if data is not None:
        headers['content-type'] = 'application/octet-stream'
    names = ';'.join(sorted(headers))
    fields = ''.join(f'{k}:{headers[k]}\n' for k in sorted(headers))
    canonical = '\n'.join([method, path, '', fields, names, digest])
    scope = [timestamp[:8], _REGION, 's3', 'aws4_request']
    context = '/'.join(scope)
    signing = ('AWS4' + os.environ['KD_S3_SECRET']).encode()
    for part in scope:
        signing = hmac.digest(signing, part.encode(), 'sha256')
    message = '\n'.join(['AWS4-HMAC-SHA256', timestamp, context, sha256(canonical.encode()).hexdigest()])
    signature = hmac.digest(signing, message.encode(), 'sha256').hex()
    headers['authorization'] = (
        f"AWS4-HMAC-SHA256 Credential={os.environ['KD_S3_ID']}/{context}, "
        f"SignedHeaders={names}, Signature={signature}")
    request = Request('https://' + _HOST + path, data=data, headers=headers, method=method)
    try:
        with _opener.open(request, timeout=12) as result:
            if 'range' in headers:
                if result.status != 206 or not result.headers.get('Content-Range', '').startswith(f'bytes {start}-'):
                    raise OSError('Invalid S3 range response')
            return result.read()
    except HTTPError as exc:
        exc.close()
        if exc.code == 404:
            raise FileNotFoundError(key) from None
        raise OSError(f'S3 returned HTTP {exc.code}') from None


def get(key, start=None, end=None):
    """Read an object or an inclusive byte range (zero based)."""
    return _request(key, start=start, end=end)


def put(key, data):
    """Write bytes to web-v1/ only."""
    if not isinstance(data, bytes):
        raise TypeError('Expected bytes')
    _request(key, data=data)
