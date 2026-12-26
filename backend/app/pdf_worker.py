"""One request per process. Read only from stdin and emit only JSON."""

import json
import sys

if sys.platform.startswith("linux"):
    import resource

    resource.setrlimit(resource.RLIMIT_CPU, (5, 6))
    resource.setrlimit(resource.RLIMIT_AS, (512 * 1024**2,) * 2)
    resource.setrlimit(resource.RLIMIT_CORE, (0, 0))

import pymupdf


def extract() -> list[str]:
    data = sys.stdin.buffer.read(5242881)
    with pymupdf.open(stream=data, filetype="pdf") as pdf:
        if pdf.needs_pass or pdf.is_repaired or len(pdf) > 100 or pdf.embfile_count():
            raise ValueError
        pages = []
        for page in pdf:
            pages.append(page.get_text())
            if sum(map(len, pages)) > 1000000:
                raise ValueError
        return pages


if __name__ == "__main__":
    try:
        sys.stdout.buffer.write(json.dumps(extract(), ensure_ascii=False).encode())
    except Exception:
        sys.exit(1)
