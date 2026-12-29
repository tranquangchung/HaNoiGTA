# . tools/van_hanh/q.sh <thư mục ảnh và log>; rồi: q <tên> [BIEN=..] <bài thử.py> & q ... & wait   (T = số giây tối đa)
O=$1; mkdir -p $O; export PYTHONPATH=tools/studio
q(){ n=$1; shift; s=${@: -1}; set -- "${@:1:$#-1}"; mkdir -p $O/$n; env OUT=$O/$n SIZE=900,560 "$@" timeout ${T:-85} python3 -u tools/studio/play.py $s > $O/$n.log 2>&1; echo "$n rc=$? FAIL=$(grep -ac FAIL $O/$n.log) $(grep -aE 'PASS|FAIL|VERDICT|KETQUA' $O/$n.log | tail -1 | cut -c1-150)"; }
