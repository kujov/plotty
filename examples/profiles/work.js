function parse(s) {
  let n = 0
  for (let i = 0; i < s.length; i++) n += s.charCodeAt(i)
  return n
}
function render(n) {
  let out = ""
  for (let i = 0; i < 200; i++) out += String(n + i)
  return out
}
function handle() {
  const s = JSON.stringify({ a: Array.from({ length: 500 }, (_, i) => i) })
  return render(parse(s))
}
function main() {
  let t = 0
  const end = Date.now() + 400
  while (Date.now() < end) t += handle().length
  return t
}
console.log(main())
