# Names that are CALLED in a file but never declared there (lost in a merge).
# Usage: python3 tools/undef_check.py  -> exit 1 if any
import re, sys, glob
KW = set('if for while switch catch function return typeof await new super import constructor async of in do else void delete throw case yield'.split())
GL = set('''ch7_ fines rgba calc Math Object Array String Number Boolean Date JSON Map Set WeakMap WeakSet Symbol Promise Error TypeError RangeError RegExp parseInt parseFloat isNaN isFinite
setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame requestIdleCallback queueMicrotask fetch alert confirm prompt atob btoa structuredClone
getComputedStyle matchMedia Image Audio Path2D URL URLSearchParams Blob Worker WebSocket Event CustomEvent KeyboardEvent MouseEvent PointerEvent TouchEvent Float32Array Float64Array Uint8Array Uint16Array Uint32Array Int8Array Int16Array Int32Array
Uint8ClampedArray ArrayBuffer DataView TextDecoder TextEncoder encodeURIComponent decodeURIComponent BigInt Proxy Reflect Function MutationObserver ResizeObserver IntersectionObserver OffscreenCanvas AudioContext SpeechSynthesisUtterance createImageBitmap FileReader File FormData AbortController ImageData FontFace'''.split())
bad = 0
for f in sorted(glob.glob('src/**/*.js', recursive=True)):
    raw = s = open(f, encoding='utf8').read()
    s = re.sub(r'/\*.*?\*/', ' ', s, flags=re.S)
    s = re.sub(r"'(?:\\.|[^'\\\n])*'|\"(?:\\.|[^\"\\\n])*\"", "''", s)
    s = re.sub(r'`(?:\\.|[^`\\])*`', lambda m: ' '.join(re.findall(r'\$\{([^}]*)\}', m.group(0))) + '\n' * m.group(0).count('\n'), s)
    s = re.sub(r'(^|[^:\\])//[^\n]*', r'\1', s)
    for n in sorted(set(re.findall(r'(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(', s))):
        if n in KW or n in GL: continue
        q = re.escape(n)
        if re.search(r'(?:function\*?|const|let|var|class)\s+' + q + r'(?![\w$])', raw): continue   # declared
        if re.search(r'(?<![\w$.])' + q + r'(?![\w$])\s*(?!\s*\()[,=})\]:;]', s): continue          # param / list / destructure / assigned
        if re.search(r'(?<![\w$.])' + q + r'\s*\([^()]*\)\s*\{', s): continue                       # method shorthand
        if re.search(r'(?<![\w$.])' + q + r'\s*=>|\bas\s+' + q + r'\b', s): continue
        line = s[:re.search(r'(?<![\w$.])' + q + r'\s*\(', s).start()].count('\n') + 1
        print('%s:~%d %s()' % (f, line, n)); bad += 1
print('undef:', bad); sys.exit(1 if bad else 0)
