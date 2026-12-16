set -e
mkdir -p work/hi
for name in $@; do
 case "$name" in
 bones)    opts="custom bones 2 0 7 104 2.4,1.55,2.4,2.5 fast";;
 stone)    opts="custom stone 3 0 3 25 0.6,0.6,2.35,2.2,1.4 fast";;
 fire)     opts="custom fire 5 0 3 11 0.9,1.8,1.6,2.3,1.8 fast";;
 strike)   opts="custom strike 0 1 267 122 .6,5.65,2.65";;
 win)      opts="custom win 0 1 267 125 1,2.6,5.5";;
 *)        opts="$name";;
 esac
 node src/capture.mjs ${=opts} >"work/hi/$name.log" 2>&1
 echo $name $(ls work/hi/$name|wc -l)
done
