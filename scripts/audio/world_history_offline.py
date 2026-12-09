"""Run an already-installed speech engine with outbound networking disabled by the kernel."""
import ctypes, ctypes.util, errno, os, runpy, socket, sys
for key in ('DO_NOT_TRACK','HF_HUB_DISABLE_TELEMETRY','HF_HUB_OFFLINE','TRANSFORMERS_OFFLINE'):os.environ[key]='1'
lib=ctypes.CDLL('libseccomp.so.2',use_errno=True);lib.seccomp_init.argtypes=[ctypes.c_uint32];lib.seccomp_init.restype=ctypes.c_void_p;lib.seccomp_syscall_resolve_name.argtypes=[ctypes.c_char_p];lib.seccomp_rule_add.argtypes=[ctypes.c_void_p,ctypes.c_uint32,ctypes.c_int,ctypes.c_uint];lib.seccomp_load.argtypes=[ctypes.c_void_p];lib.seccomp_release.argtypes=[ctypes.c_void_p]
sc=lib.seccomp_init(0x7fff0000);assert sc
for call in ['connect','sendto','sendmsg','sendmmsg']:
 num=lib.seccomp_syscall_resolve_name(call.encode());assert num>=0 and lib.seccomp_rule_add(sc,0x00050000|errno.EPERM,num,0)==0
assert lib.seccomp_load(sc)==0;lib.seccomp_release(sc)
# A denied localhost connection verifies the block without contacting any external service.
with socket.socket() as s:
 try:s.connect(('127.0.0.1',9));raise RuntimeError('Network guard failed.')
 except PermissionError:pass
import importlib.util
if importlib.util.find_spec('onnxruntime'):
 import onnxruntime as ort
 ort.disable_telemetry_events()
print('Offline inference: outbound connections and sends are blocked; ONNX telemetry disabled.',flush=True)
args=sys.argv[1:];sys.argv=args;sys.path.insert(0,os.path.dirname(os.path.abspath(args[0])));runpy.run_path(args[0],run_name='__main__')
