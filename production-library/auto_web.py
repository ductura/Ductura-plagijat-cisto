"""Private Croatian Wikipedia HTML archive. Standard library only.

Caller authenticates the cron endpoint and serializes jobs across replicas.
get(key) -> bytes or FileNotFoundError; put(key, bytes) -> durable or raises.
Never render archive HTML on the app origin. Serve as an attachment.
A match identifies a page, not equality between revisions and indexed text.
"""
import base64
import gzip
import hashlib
from html.parser import HTMLParser
from email.parser import BytesHeaderParser
from email.utils import parsedate_to_datetime
import json
import os
import re
import threading
import time
import unicodedata
import urllib.error
import urllib.request as web
from urllib.parse import quote,unquote,urlsplit
import zlib

PREFIX='web-v1/'
STATE=PREFIX+'state.json'
SEED=(
    '7d4e672dfa243c72b3cb4f6c59ce8d4857698206e875254aa9214226b800f597',
    '037c0e246e10d5905ad73699f4c1c2579e7ff0bd09fee2e77cb322b26ca00197',
    '92874499382a2fd0f46e4a5600150527b8a971a5e854fd4773b308eaebff7a4c',
    'afb306eba537ca9ecb67a759f6435c3646e2a995d2580254b1cb38a0f541744e',
)
N=100000
PREVIOUS=['02f633399b20ec599614015e215063119bb4c0f3b5aacd38a7078ad057ca34d1', '05b143ab08ac293734422de128f985a839830c8b37072c7b0f7f74ed4924a0ab', '05ee21b9088cbbea1979fb3012d692b6dc3ace70fd76c68b1aeb4a73ddf0aa38', '0617bfbff6275f4ce85aa04af6d03832642aa06be05aeb86cdc797c379709c98', '0b7675f533ff3e8b2da1c12dba6065b5ed2d383c90902538ab8c74ec72af6243', '0c6da035c00041728566b4d87bc9edf94e71b9ce2e6a8d6e29cf3002906a0884', '0c7a71229c1547a651f3b343242b724a8887cd6aba82555f42ad7013138df95c', '0c82de97b2bbc5287eddbd275fb166a897327afd68bfe56a6d3968345a31949e', '0e31352c1e7c75f5666a808442d6a9d98c38d943c89c1be813734d646de5e455', '0eb2a8740d8d9cd662e6ede217bcbff0a289b0b5982acf7d38762e9b1b8763af', '11e4a5a5bb722fa8cd72791844ffe6494bd4686bc7e689ba62602dd604406d7a', '13e685368715d9f33b9e930fcb9549917c1c14ccd51f29705b3ec569e8051412', '13f7e518e51772bf4bd4c26508c7869c3a367ef91674ae3b27fece230a96d5ae', '1450e4f18e11d0476a067eafad24c1b829b1df1b84ff7a77c6f9bd5cfd0a79d1', '15183c8f9c4dc80adfad265f7d6593aec8acaf9ee24d48a5aa3264da55fe0ad8', '17ef245450ef195ac8c74529e98d30540f8223289ae3f59f4ae4f544c774d502', '18185cf701a3ec13ae9ace0bf8c4f851d9849a792f16ee39355c327a0c538b77', '1b8d9348b519bc568b1ebf9550a2c2fec0823cc061a9d579d87f8484a3afc0ff', '1c23fa68556ed8c8390b0a9b7be558aee5d92866509ba1da5408b9001351a910', '1c5e631171530c3bb65fb8cc694c2065dec5cb766092caa6c153ebd21d11eb82', '1c6338ea395b5f55927985731d9d095ac1281a0cd10b3eea48fb49c2c88dfdef', '1dee7a279149bad7687640076dbd66591c4d452f357e12e669eae132a4e768eb', '1e93ff3d06a59e1f3ed2acdaa3d464d98d8228cfc541751cd11bd539bef8a385', '1f4248b0ab35b2a8ba879cf506b6cc7f8d12f4aae7ccc35db1b0f6a1d6de3c81', '1fae482dab7babeb11f1e1d76ed247d85e51a67684c3868c376f254d4e432ad1', '2592972f3e06d5a2fdf7f342792dbcdfe0c18247b20d3aade2cd2e013d78300c', '2788968d3962f7256e9691ad8900240a2a7c099c16ff02e3ff4dc88c540d333a', '27d383ebfe16edaefbc8023f3dcd635af5011638cabc3ac52f01f41d6cb875b8', '2a24236b5c5805fdc11b5a3adbc6616a78466264987f2a38531624f3a2cb7377', '2c1c9da81451d69662d47a1e8568a5b323c445506793c619b7b74a2f0619a66c', '2ca79282c913ff88e82ef08a2fa5ed68eac3d6bf0cd3f0820850fa4976436ad9', '2d5053c9519fa0ff4d969ab1b58e52cbfd390f0c78a5f39892602cf3172f5ba1', '2f421d62bafd7d9d140e935f2f7808d32b535e300ea79a119a800d6bcaea0f00', '30e60b00136ae142e5754dec9397636d979e71d12f2436dfc4ca10b0541cbf67', '3296e2a400295bc96e5eba566303419f41b0624b37065dd8189821ec7413b054', '354d68777e95852639267610ba51f4d674ec77c4cf12144440a9658fe4c001f8', '396c110b18ee5e1e52e27d81d5b91b6fa1831ff4e93d55f3a7250c0b3e6c802e', '399ae56db33c9e4e7eb368e7607d364d4b025bc00c75649f16d76a4c020f440b', '3eafbf5bd2b08e2e59121d04dca143a6c2e97df29e7db8ce65fbeea1d7b195ea', '3fc5021a721fe6ceea4aa56796ba8d577154fd719773c413d000da4804ad4358', '40c543f833c0893c8e3429828861eb69f828b9934b1cdfdaa3371722cb91b2aa', '42589f15fb016ff21b650a9d439e446bb1aec2b3e2bad81124198abe3a598e2f', '44c2590f9c35dbacdcb9ff32f71ec92a1a6e96aa9b5209f53b7a9c08ecb41ae6', '45a39ce5a407f5f1f20bc72b21994a13dbd78b7e0b52b52e36f4980da8dbac0e', '45c4ef8fde895b45d6b17ed3b3f57a22c9592e1f67cafaabd34d79787461b868', '484a1d961664178d071a076b31471ce5eee88f38719ac7e10d4c9397014f47f9', '48d545ed72e9a8592d2f624620f34a6f2d5e8e14b2a89a1175749a4e255e4735', '49b19af9757ccc5ef248a6cc05afe8267501df06191eab5b7e2aa3fdaae10f3e', '4b124e4a9cb74ef0c7b3296ede8795a4a4bc703665ea79a7a2a9051c6d51b6b1', '4daae8ca39b76999540584105de263d53287f9f93ca6c3b274de0a9feeccb9bf', '4df4c9acbfff89252bed2aa2298c802d58df295217c1804c7d978cc74d1ce462', '4f86804696e96da09f70b3761421bd05f296b444b3131b0a857c043c2cd417ae', '501ce7a635a6b0fc77d18b97a9ccb9a7c900070c56dcb98127d713d40385d8c3', '513a176cde953288980030096184148cb8d1c4f1cf8af62a2a78791832311207', '54807917604307822b7b6ee43835f7f1c1ba8257bfdc16e71f334d6c1b201a3b', '5696a2415c7eae541e9e307dd670b1322e2c3b92009bd08027087a65947d0706', '574322effb273567fd9f88cedbe11011de627071db3799fd2c5e5d86bfee0f77', '584ff36edd3e1c5ccce5be04aa82b8b9a7fd91299d72516c5f5f51ee67edd09f', '58f3753588888ec85e693889814db7598cdb914c421ddd709d9fb8dc877cb970', '5c428b7c0179d9555976b974d005d0e452db3c1de432c23b1bf2ff7ea3ca9d55', '5de48a9a5ae6d8e38f4cb8f27dfe0fc4953fd5de18b96aa33ca89588ce9b0c4e', '60ed5eac22892d54609ea73433b7c076302ef84c1162a08256f8af8c1a8f7f18', '63267ca06b7359317a7f22ff72334c06d0442444e3b37de24b6503e34f7200ef', '6333ff3ce3f08cf67f239ef59309e378aef5ba628baab123a792f0b51e803ea6', '646c8688dcec5445e665ee00efd46061e2295c120d4dcaaea9bc58b3166f06f9', '65f0420d97eade458a6c22a05603e5b5e3a4ae938e8ab13a7a61741c535660f3', '67414f945d709f32d2d2d17a2facdad12e5e2aaff5e8b143888ae2ef06dec811', '67880997cef8bc695d5923c202b2058fde103bb0001330c0c2f41c9e3a69ae90', '6845d5173bd1f2f81927b4ea2f21976d415d31775949b6cfaca102312daa0630', '6919fc6845938b0d01f0222aeab3adb95e5debfd41e68809a01fcb28f0773c69', '6963ea314b1fe1eaa8b90149dfd0cb881cf6a58d568b768e0003efafa31fe840', '6aa9cf100be175e2ca896e7663505e69a183316d1e57956366cb6dca8f2b3263', '6ba414d9f88e367227ea3bdc393d3bbc43c43b0b187d290558890aaf71850406', '6ff063d7542db2d4377f27ab6e57750bdcf167481ac651c1a95509abc9bc8144', '70b1355011df927c83e78152ba6ceb6acac4bceb64d5167e171f0ffae9f8a997', '748e4f22e9cff172e7bd8f3533c6617357b574857c6fa6ca9378fbb9967f3e4f', '772d8e59431ed3eb12dc846150baca6dcfb8f24b1a66418a73c60dc9a1321d5d', '78515dff491b52a2d54e2a55434fa978606db2d95916ac1fd58729513d172bce', '78e10dbb8a38d6f9453626994758618a7ad5f230fdd4d0ed9ccafc9250f23275', '790de109f5ce09e86400c156ef208d292812d5e5eec693003eab01faaa66356c', '7abdb34a05ebcdae07db9f1e62f33c3f73cf6ff5b805b92a4eca89bee3300dc9', '7f171627263feab9ee9a03f911a7fe42bdd1f68e0ff6ccc7e606bbfaa6b5ade5', '7fbe1bce23d028bdb283b4d9552572bbf088a9aab1b23efa96bd1d44d2425734', '80fde860e93edd16ea3471a5ef807fa5fb398bc9181c6440e4b8f6bb80906935', '841ca1e14550d370a5faffedb30658e5abe39bfa0d74bc1eb5639c3dc833c886', '84723c1d3c5e967187675c44e40ace11ad6682df74740a75c9b8c5355d5b83f7', '847b55b8db8291f67a2af7c07b95c290b9b081cf492e7dae6a1161433b8f3ff1', '85f9e9f10a77346ec3c6b6674f347cc1dfc0bd08b45e63901cfe2f1b525c521c', '86ec7cd1825fd6f8db7e121a0dd77a8e754fedc0037d0c2ec55d19494622bb11', '8804b5840e1ef9fefd48c43933449cb75e614562117b2d81121384b5ad49180b', '88ec2cc37e42ccf6e90cd085355f3edc1fc8880e9cda9b6dbfda10c7e40911fa', '892cb43dc50933c0021cd8901cd5defcadb103e11c4e765d22e2c5b1d6396963', '894973a510e7c76750af3da73c7114b39d2687ed8a10e5958c56104de2694acc', '8a9ebcb16d75fd674c6c7e39205232c10860141eab4b5a7b36604c06c3b99a49', '8b3c224411ec92462b8bd7ab591d81d677462a9546d34d65e57689f520bcf87f', '8c8befa919e579822c9b8451999d8e13a35eed724ec6f8d012810da566662cd1', '8e4daac514ca19d7a4402ad80f4711078511432c3c7436abb86ca03e13d367c5', '8f0d59834eb3641e4ffd65e9b1cb9df38ba08cb7379f11aa4d4d7ee2bd59ddc3', '91a41d294ea5bc4e98ca6ac9c7a0b169ac964d83799808788327612069e747fa', '9200a0ced12bc9f5165363740cf23478c79a49bc4a75e2104c69de1ed9a94917', '93dc656d6f9c8795082465156a69eb907fd27951136ae91c231e71f51e522623', '93fc2aecb9f260ddb9b3fdd398a60e50b252e22a88d4a156a66fe7b900572cc7', '978faaa00828c94c5128d4e1afa8f438f4462555fdd577b1ee264e882170c479', '99e14ccdf731bc27edcaad860fc59b84d268209e90ec68b8d3dc3331a2bf8c0c', '9d846d2af584352651a8be2b446ab95318fad2ba394fbf4ab9660a9cbb93c3d7', '9edc15512345348a7354a77c2dfb3e76698fe5120cceba42b19c1e665e66ff1b', '9f980e4af4ae017cc8cef20897e18742acb955c9bc97bace178513156134bcb2', '9fdffbcebfdb74f4ec6f49d5995c041bfa1fa959042b97f4d6bbbaff8ff6aa54', 'a0770980abf2c664f30e27a6fa591060a7e54a8709383c863afe27f032c09826', 'a63e0f2e054468b2bf6af4abcbead0949e91688e1ddc789a537503089cf76c95', 'aaffdc97ecaa0ca0f0bd861b11c3596d4cafade2b2f189ee9cb9a8c5584c7523', 'ac9b7a3c096ebe7339db0e1ecdd0e16b856a86041992a70c68509f5c1d88f6bc', 'ad8e43a0f416b83abbfe17520d7d75ecfea2dd28b347999bf3f3e883e8ec1140', 'ae5c926a76bdc71fc6a12d4a702c7a1d7586ff9f721094279097e7e34f9481bb', 'ae880340ca361287d0052a89d73d579dcb96e6c87983f168864b3fb8c7bebedd', 'af0ea7253093cd2b706e9ad76e996bcbdfbc3125125ca4b4162a5e9a222ba3ba', 'b0854cdbc6a104fcd4be30846754b06ea03b8e72c360123d08350132149ca947', 'b3b9f53804a294574184e2de99f4b59852eb70c6072a9c7f2569bcc22be5966d', 'b73d9acb1608b8d3988002c08053d458380a9c22f4f7230c9b0aa7a5db4f46a1', 'b846a56203bc19796eadd6862e46e7a8654f1a7e6c6d81e65b614e7c92fb5876', 'b890a06dcfcc3b9dff50c28d663d834a30a83c859cb9bef313a18c67e388e795', 'ba45374af4e64285c7a8b38b121bc85e94a120b7e63f638e7b3f26e78d4ef428', 'bb2e567fea0f7f6b090ba40d369a23ea7513c5a8d29b6ebc499c299d7c91fa6e', 'bc0884c538cefc8ca413fc7dc849807a439866d372455253f431d26d5431b592', 'bc5a235a5839e83b3a0dd87a6328b4f5e431776d14da4cf04c5072e88315c80d', 'c1a91da0f3fdf06804c4ed008da267b12bd937ac7986d52fb1456eb139224fda', 'c32c619162f526e581dd44a3fae74ba453435a5cfc7b5de075dd62d1b02c8d56', 'c68049aa5aafe7c9650ea91609e4f600c211833a4d061df2c2b60a089ce55a7f', 'c6e6c233f4cfe9e86494d2921a0285472c98feceede2231fb43a97b223d119dc', 'c7f45111e01596d6b1477f0c253f2bb5e7d407e6a6584c01b670086ca33e4dae', 'c93d0a2e843a0afae1751792f8ec1d777bce43bdc1bc64417da67ffad6dbb49e', 'c9876fd7e24387620b3df5775339be4ca3a50d447de77e978aafeb6ba207d29a', 'ca5da197b12ca17095d782d578ecd65a72993ce2ff39eacc2b55b93743b1eba7', 'ce2ab6b0207e21599a98d4ec3d8806e89e278617cde5aa1e558d66588e574825', 'd2274eb6b55e15857ec833ea3a5b17bd1152a8c8d6d9c348a6ed0704a0276144', 'd4117488382d55816f85ce8e5cdd1ad7296b049a7e1d48dc7234e1d1cc4d3f4d', 'd836070d3a90e078c5178a7f2334cec21f597f1c7697446fe9faf3dd2f383363', 'd8b50b59a3f2cc2a0d079cac6b9a4d944d42a2c8742b90e0b24336b830efaf0c', 'd9897805a7aa075e8c4382ef5153f147543ca418f452654cf473dce1027d5f02', 'd9d1a424267d832fd9e6b329915c29a915bd79ac8cc77819e4d130ecfbe4d050', 'da53989a426ed448b6c1e21b8ae83398b73635d1e5a7d06257ec3f84acda297a', 'dc95bf3474f58058fe63eaa05971fdb85f7cff5ba6cf6da2ab7a2eb308e5c819', 'dd5a326a1a7697e43d7b89b3611431ce6939eeb694bbc39bb4013b2359f9bc30', 'def311ba5767c963bd1d784dd042cc77aaa6a3f27f6f151a34d8ad286a96fd4c', 'e02a06bf6bfc11f184e402a58a6ca097aa9552cd40b6e77c0391bf635b44ee65', 'e179fe7775fe3d2bd974b6f798496c84f414222fbbc789055bb913728746249f', 'e4711da836b9451e5c9c22addde1c0483e7a29aedf3786a29c471572a10b4d83', 'e4db44cdf9304162bbec092bb2e660d7395eb977a2b040887fe78d2c1bf7154a', 'e5168bd0ae185ecc083412d1a8362779e1c1a241fe081177d05d831bd0cea524', 'e625714dff8afa605db8502721b831bc4c0cd34ddc9f4400896afedb8e2bf85c', 'e76aba1144f505be0952a7702e0348373dc1274347193fd678efe49106b18a9a', 'e9f22cd5c83c64328d13487668814cc4df5fda90fb47335f69c056e719a44c0a', 'e9f9960d1b90af1152adbe9133dd1f4e962b8f029b87833d86d59b86c73eaabb', 'ead96f2b4092cb653cbec9afe533ff4b367ff7d882de5c8ec330441f64889c01', 'ef4fcdd96b7dc3b014727a3daebcecd0ed86b5b9f973f9273ba53dbb196aa18b', 'ef87e58e80a13ef39a427b38a70e7ff05227d5fa778a339ee2aa4d66692c7136', 'f1a1eedb9febdfb1c5a9042accb954797b41f6dc95d24d5882057a18434b0191', 'f329cee50273f1c22735610da091a22268d4bb55d4529663123a310185b589c2', 'f693ea6cac5addc1ac1401e7d26ac22dd1e0f91ca06e67501f38c90db197f8ed', 'f780be7f5b208cbdc40b3395e94b46644aec455e93fb85f0c83dc4a39c4eff80', 'f794f36eee147d9904aad4ce3e7d7600cd2b136c5cd669cce0804fc81419d52d', 'f8028b62caa80552aa211badf6613213133d56b364b052dd056b480048de767b', 'f90617cad1ed1a47a5b379923e529ab890b4f65fe5cc4c2804dc424c09d8b877', 'fb1f36ae3b2ed08eef65595bed6bca8deff443906fcb331228ecd67ce5308d3b', 'fcb85d15b0e2df65ed5dcf94d6139e2cf4b9c1f9f252418b0d3a6bbd3adcf33d', 'fe224504c39f2b15b27b7b12b3eee2f611b0c34bd348305fc64ec684fb0151d9', 'fe496a5910d4123f4e5f08928d27115bd02695afd8f5df781a6373a9d54093aa', 'fec36b3cc31fefe0dc183e35e1b077c38bb9e98d48ec8ab9487e9a1f049f4ce1', 'feee1f00f686577d8ca11c458f22e68e7e2eb893114d9ffa1311c579b6c28bca']
TARGET=94592
WARC_COUNT=8091
CAP=2_000_000_000
# Includes the seeds plus a margin for the control record.
RESERVED=8_000_000
UA=os.environ.get('WIKI_USER_AGENT','KatedraDuctura/2.1 (Croatian public library; https://katedra.netlify.app/)')
LOCK=threading.Lock()
BASE='https://hr.wikipedia.org/wiki/'
API='https://hr.wikipedia.org/w/rest.php/v1/page/'
CC='https://data.commoncrawl.org/crawl-data/'
class Skip(Exception):pass
class NoRedirect(web.HTTPRedirectHandler):
    def redirect_request(self,*a):return None

def _sha(data):
    return hashlib.sha256(data).hexdigest()

def _json(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode('utf-8')

def _gzip_read(data,maximum):
    obj=zlib.decompressobj(31)
    result=obj.decompress(data,maximum+1)
    if not obj.eof or obj.unused_data or len(result)>maximum:
        raise ValueError('incomplete or oversized gzip')
    return result

def _docname(h):
    if not isinstance(h,str) or not re.fullmatch('[a-f0-9]{64}',h):
        raise ValueError('invalid text hash')
    return PREFIX+'docs/'+h+'.json.gz'

def _unpack(data,h):
    meta=json.loads(_gzip_read(data,12_000_000))
    raw=meta.pop('html').encode('utf-8')
    if meta['text_sha256']!=h or _sha(raw)!=meta['original_sha256']:
        raise ValueError('archive hash mismatch')
    return meta,raw

def lookup(get,text_hash):
    """Return (provenance dict, verified original HTML bytes), or None."""
    try:data=get(_docname(text_hash))
    except FileNotFoundError:return None
    return _unpack(data,text_hash)

def _title(s):
    return unicodedata.normalize('NFC',re.sub('[ _]+','_',s).strip('_'))

def _key(url):
    p=urlsplit(url)
    if p.scheme not in ('http','https') or p.netloc not in ('hr.wikipedia.org','hr.m.wikipedia.org') or not p.path.startswith('/wiki/'):
        raise Skip('host')
    key=_title(unquote(p.path[6:]))
    if not key or len(key)>165 or re.search(r'[:/#?%\\\x00-\x1f]',key):
        raise Skip('title')
    return key

def _license(url):
    m=re.fullmatch(r'(?:https?:)?//creativecommons\.org/licenses/by-sa/([34]\.0)(?:/deed\.(?:hr|en))?/?',url or '')
    if not m:raise Skip('license')
    return 'https://creativecommons.org/licenses/by-sa/'+m[1]+'/'

class _Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.heading=False
        self.title=[]
        self.namespace=self.rev=self.license=None
        self.main=False
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        ident=a.get('id')
        rel=a.get('rel') or ''
        if tag=='h1' and ident in ('firstHeading','section_0'):self.heading=True
        if tag=='link' and rel=='license':self.license=_license(a.get('href'))
        if ident=='mw-content-text':self.main=True
        if tag=='html':self.rev=(a.get('about') or '').rsplit('/',1)[-1]
        if a.get('property')=='mw:pageNamespace':self.namespace=a.get('content')
        if ident=='redirectsub' or 'redirectMsg' in (a.get('class') or '') or re.search('mw:PageProp/(?:redirect|disambiguation)',rel,re.I):raise Skip('redirect')
    def handle_endtag(self,tag):
        if tag=='h1':self.heading=False
    def handle_data(self,data):
        if self.heading:self.title.append(data)

def _http(url,cap,start=None):
    headers={'User-Agent':UA,'Accept-Encoding':'identity'}
    if start is not None:headers['Range']=f'bytes={start}-{start+cap-1}'
    else:headers['Accept']='application/json'
    with web.build_opener(NoRedirect()).open(web.Request(url,headers=headers),timeout=16) as r:
        if start is not None:
            if r.status!=206 or not r.headers.get('Content-Range','').startswith(f'bytes {start}-{start+cap-1}/'):raise OSError('range')
        elif r.status!=200 or r.headers.get_content_type()!='application/json':
            raise OSError('invalid API response')
        raw=r.read(cap+1)
        if len(raw)>cap:raise Skip('large')
        if start is not None and len(raw)!=cap:raise OSError('short')
        return raw

def _digest(data):
    return 'sha1:'+base64.b32encode(hashlib.sha1(data).digest()).decode('ascii').rstrip('=')

def _warc(row):
    crawl,path,start,size=row[3]
    if (not re.fullmatch(r'CC-MAIN-\d{4}-\d{2}',crawl)
        or not re.fullmatch(r'segments/[0-9.]+/warc/CC-MAIN-[a-zA-Z0-9._-]+\.warc\.gz',path)
        or not 1000<size<=1000000 or start<0):raise Skip('locator')
    src=CC+crawl+'/'+path
    raw=_http(src,size,start)
    data=_gzip_read(raw,5_000_000)
    if not data.endswith(b'\r\n\r\n'):raise Skip('record')
    head,payload=data[:-4].split(b'\r\n\r\n',1)
    http,body=payload.split(b'\r\n\r\n',1)
    w=BytesHeaderParser().parsebytes(head.split(b'\r\n',1)[1])
    if (w['WARC-Type']!='response' or w['WARC-Truncated']
        or not re.match(br'HTTP/1\.[01] 200 ',http)
        or not re.search(br'Content-Type:\s*text/html',http,re.I)
        or int(w['Content-Length'])!=len(payload)
        or w['WARC-Block-Digest']!=_digest(payload)
        or w['WARC-Payload-Digest']!=_digest(body)):raise Skip('digest')
    original=w['WARC-Target-URI'].strip('<>')
    if _key(original)!=_key(row[1]):raise Skip('url')
    page=_Page()
    page.feed(body.decode('utf-8'));page.close()
    if not page.main or not page.license or _title(''.join(page.title))!=_key(row[1]):raise Skip('identity')
    revision=re.search(br'"wgRevisionId"\s*:\s*(\d+)',body) or re.search(br'[?&;]oldid=(\d+)',body)
    if not revision:raise Skip('revision')
    return body,dict(provider='Common Crawl',license=page.license,revision=int(revision[1]),
        warc_url=src,offset=start,length=size,warc_sha256=_sha(raw),
        warc_id=w['WARC-Record-ID'],capture=w['WARC-Date'])

def _rest(row):
    key=_key(row[1])
    api=API+quote(key,safe='')+'/with_html'
    doc=json.loads(_http(api,5_000_000))
    if not isinstance(doc,dict) or 'error' in doc:raise OSError('Wikimedia API error')
    if (doc.get('key')!=key or _title(doc.get('title',''))!=key or doc.get('id')!=row[2]
        or doc.get('content_model')!='wikitext'):raise Skip('identity')
    license=_license(doc['license']['url'])
    rev=doc['latest']['id']
    page=_Page()
    page.feed(doc['html']);page.close()
    if page.namespace!='0' or page.rev!=str(rev) or not isinstance(rev,int) or rev<=0:
        raise Skip('revision')
    return doc['html'].encode(),dict(provider='Wikimedia REST',license=license,revision=rev,
        api=api,capture=doc['latest']['timestamp'])

def _pack(row,warc):
    h,url,page_id=row[:3]
    body,meta=_warc(row) if warc else _rest(row)
    if not 1000<=len(body)<=4_000_000:raise Skip('length')
    title=_key(url).replace('_',' ')
    meta.update(text_sha256=h,original_sha256=_sha(body),url=url,title=title,
        authors='Suradnici Wikipedije na hrvatskom jeziku · '+title,
        attribution_url='https://hr.wikipedia.org/w/index.php?oldid='+str(meta['revision']),
        indexed_page_id=page_id,downloaded_utc=time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),
        same_revision_verified=False,html=body.decode('utf-8'))
    return gzip.compress(_json(meta),compresslevel=5,mtime=0)

def _seed(get,n):
    raw=get(PREFIX+f'seed/{n:04d}.json.gz')
    if _sha(raw)!=SEED[n]:raise ValueError('seed integrity')
    rows=json.loads(_gzip_read(raw,15_000_000))
    if len(rows)!=25000:raise ValueError('seed count')
    return rows

def _pause(s,e):
    code=getattr(e,'code',0)
    header=(getattr(e,'headers',None) or {}).get('Retry-After','')
    until=time.time()+(86400 if code in (401,403) else 7200 if code in (418,429,503) else 1800)
    if header:
        try:until=max(until,time.time()+int(header) if header.isdecimal() else parsedate_to_datetime(header).timestamp())
        except (TypeError,ValueError,OverflowError):pass
    s.update(status='paused',until=int(until)+1,http=code)

def run(get,put):
    """One bounded batch, private callable only. No project credentials in output."""
    if not LOCK.acquire(blocking=False):return {'status':'busy'}
    try:
        try:s=json.loads(get(STATE))
        except FileNotFoundError:
            s=dict(phase='warc',cursor=0,saved=0,bytes=0,skipped=0,until=0,status='ready')
        if s['until']>time.time() or s['status'] in ('done','quota'):return s
        start=time.monotonic()
        part=None
        s.update(status='active',http=0,until=0)
        for step in range(55 if s['phase']=='warc' else 16):
            if time.monotonic()-start>=235:break
            if s['phase']=='warc' and s['cursor']>=WARC_COUNT:
                s.update(phase='api',cursor=0)
                break
            if s['cursor']>=N or s['saved']>=TARGET:
                s.update(status='done')
                break
            warc=s['phase']=='warc'
            n,j=divmod(s['cursor'],25000)
            if n!=part:
                rows=_seed(get,n)
                part=n
            row=rows[j]
            if row[0] in PREVIOUS:
                s['cursor']+=1
                continue
            name=_docname(row[0])
            try:data=get(name)
            except FileNotFoundError:data=None
            if data is None:
                if step:
                    time.sleep(2 if warc else 15)
                if time.monotonic()-start>=235:break
                try:data=_pack(row,warc)
                except urllib.error.HTTPError as ex:
                    if ex.code not in (301,302,303,307,308,400,404,410,414) or (ex.headers or {}).get('Retry-After'):
                        _pause(s,ex);break
                except OSError as ex:
                    _pause(s,ex);break
                except (Skip,ValueError,KeyError,AttributeError,TypeError,zlib.error,RecursionError):
                    pass
                if data:
                    if s['bytes']+len(data)+RESERVED>CAP:
                        s['status']='quota'
                        break
                    put(name,data)
                    s['saved']+=1
                    s['bytes']+=len(data)
                else:s['skipped']+=1
            else:
                meta,_=_unpack(data,row[0])
                # Crash recovery: a blob can precede its checkpoint. On the REST pass
                # an already counted Common Crawl capture must not be counted twice.
                if warc or meta['provider']!='Common Crawl':
                    s['saved']+=1
                    s['bytes']+=len(data)
            s['cursor']+=1
            s['updated']=int(time.time())
            put(STATE,_json(s))
        if s['status']=='active':s['status']='ready'
        s['updated']=int(time.time())
        put(STATE,_json(s))
        return s
    finally:
        LOCK.release()
