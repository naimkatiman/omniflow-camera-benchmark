"""Print a slice of one part of a pptx. Usage: python -I peek.py <deck> <part> [start] [length]"""
import sys
import zipfile

z = zipfile.ZipFile(sys.argv[1])
if sys.argv[2] == "--list":
    for i in z.infolist():
        print(i.file_size, i.filename)
    sys.exit()
data = z.read(sys.argv[2]).decode("utf-8")
start = int(sys.argv[3]) if len(sys.argv) > 3 else 0
length = int(sys.argv[4]) if len(sys.argv) > 4 else 4000
print(len(data))
print(data[start:start + length])
