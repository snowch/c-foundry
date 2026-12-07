"""Actual retained exact F5 artifact mutation fixture; no new guest execution."""
from pathlib import Path
import copy,hashlib,json,re,sys,zipfile
from analyze import raw_frames,learner_frames,owner_frames,restored_frames
p=Path(sys.argv[1])
assert hashlib.sha256(p.read_bytes()).hexdigest()=="8104ecb3a629791ebbeb16c59cedbcda34a92ca4ff96de22422d77cd079c6e7a"
with zipfile.ZipFile(p) as z:
    reports={n:json.loads(z.read(f"tinydb-checkpoint{n}-framed-guest.json")) for n in range(7,17)}
    owner=json.loads(z.read("tinydb-journal-owner-framed-guest.json"))
    restored=json.loads(z.read("tinydb-restored-framed-guest.json"))
    embedded=json.loads(z.read("c-self-hosted.json"))["restoredTinydb"]
assert restored==embedded
seen=set()
for n in range(7,17):raw_frames(reports[n],learner_frames(n),seen)
raw_frames(owner,owner_frames(),seen)
raw_frames(restored,restored_frames(),seen)
assert len(seen)==3+9*5+2+33
def reject(fn,expected):
    try:fn()
    except ValueError as error:assert expected in str(error),error
    else:raise AssertionError("actual retained artifact mutation accepted")
# Genuine complete CP8 GCC frame substituted into the missing CP9 GCC slot.
seen8=set();raw_frames(reports[8],learner_frames(8),seen8)
wrong=copy.deepcopy(reports[9]);wrong["stages"][0]=copy.deepcopy(reports[8]["stages"][0])
reject(lambda:raw_frames(wrong,learner_frames(9),seen8.copy()),"wrong exact ordered frame")
# Keep exact CP9 role/label, coherently reframe its actual raw capture with
# the nonce from an already-completed CP8 stage. Lane-wide ledger rejects it.
wrong=copy.deepcopy(reports[9]);a=wrong["stages"][0];b=reports[8]["stages"][0]
old=re.search(r"([a-f0-9]{32}):BEGIN$",a["begin"])[1]
new=re.search(r"([a-f0-9]{32}):BEGIN$",b["begin"])[1]
assert old!=new
for field in ("begin","end"):a[field]=a[field].replace(old,new)
a["capture"]["raw"]=a["capture"]["raw"].replace(old,new)
reject(lambda:raw_frames(wrong,learner_frames(9),seen8.copy()),"wrong current raw marker identity")
# Wrong same-frame metadata and last completed identity cannot pass.
for field,value in [("project","tinydb-app"),("phase","edited"),("compiler","clang")]:
    wrong=copy.deepcopy(reports[9]);wrong["stages"][0][field]=value
    reject(lambda:raw_frames(wrong,learner_frames(9),set()),"wrong exact ordered frame")
wrong=copy.deepcopy(reports[9]);wrong["lastCompleted"]["label"]="checkpoint8_edited_clang"
reject(lambda:raw_frames(wrong,learner_frames(9),set()),"wrong exact last completed")
print("PASS actual retained F5 83 framed receipts; exact ordered role/label and lane-wide nonce; actual CP8-to-CP9 substitution, coherent duplicate nonce, metadata and last-completed mutations rejected")
