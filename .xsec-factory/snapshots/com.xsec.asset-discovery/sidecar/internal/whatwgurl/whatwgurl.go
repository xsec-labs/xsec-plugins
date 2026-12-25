// Package whatwgurl 是 WHATWG URL 标准的基本解析器（没有基准 URL 的那一支），只保留重放要用的结果：
// 成功与否、路径、查询串。Rust 用 url 2.5.8，请求目标是否合法、保留的路径和查询都由它决定；
// Go 标准库的 net/url 不是这个标准（空格、点段、反斜杠、百分号编码、主机校验都不同）。
//
// 已知与 url crate 不同的地方（偏离登记在 deviations.d/passive-scanner.yaml 的 DEV-E05A-004）：
// 域名转 ASCII 用 golang.org/x/net/idna，Unicode 数据版本和 Rust 的 idna 1.1 不同，边缘码点上两边可能一个接受一个拒绝。
// 对拍语料（tools/xsec-oracle 的 url_path_query）里的 ASCII 与常见非 ASCII 主机都一致。
package whatwgurl

import (
	"errors"
	"fmt"
	"strconv"
	"strings"
	"unicode/utf8"

	"golang.org/x/net/idna"
)

// ErrInvalid 是解析失败（url crate 的 ParseError，它的种类这里用不到）。
var ErrInvalid = errors.New("invalid URL")

// URL 是解析结果。
type URL struct {
	Scheme   string
	path     string
	query    string
	hasQuery bool
	host     string
	hasHost  bool
	port     int
	hasPort  bool
	// 凭据与片段不进入 Host/Port/Path/Query，但调用方（E-05b 代理源 URL 校验）要知道它们有没有：
	// url::Url::username() 非空、password() 为 Some、fragment() 为 Some。
	userLen    int
	passLen    int
	hasFragmnt bool
}

// HasUsername 同 !url.username().is_empty()。
func (u *URL) HasUsername() bool { return u.userLen > 0 }

// HasPassword 同 url.password().is_some()（url crate 的密码为空串时是 None）。
func (u *URL) HasPassword() bool { return u.passLen > 0 }

// HasFragment 同 url.fragment().is_some()（"#" 之后为空时仍是 Some("")）。
func (u *URL) HasFragment() bool { return u.hasFragmnt }

// Host 同 url::Url::host_str：序列化后的主机（IPv6 带方括号）；没有主机时 ok 为 false。
func (u *URL) Host() (string, bool) { return u.host, u.hasHost }

// Port 同 url::Url::port：只有显式写出且不等于协议默认端口的端口。
func (u *URL) Port() (int, bool) { return u.port, u.hasPort }

// Path 同 url::Url::path。
func (u *URL) Path() string { return u.path }

// Query 同 url::Url::query：没有 ? 时 ok 为 false，? 后面为空时是 ""。
func (u *URL) Query() (string, bool) { return u.query, u.hasQuery }

var specialPorts = map[string]bool{"ftp": true, "file": true, "http": true, "https": true, "ws": true, "wss": true}

var defaultPorts = map[string]int{"ftp": 21, "http": 80, "https": 443, "ws": 80, "wss": 443}

func isSpecial(scheme string) bool { return specialPorts[scheme] }

type state int

const (
	schemeStart state = iota
	schemeSt
	specialAuthoritySlashes
	specialAuthorityIgnoreSlashes
	pathOrAuthority
	authority
	host
	port
	file
	fileSlash
	fileHost
	pathStart
	pathSt
	opaquePath
	querySt
	fragmentSt
)

func isASCIIAlpha(c rune) bool { return c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' }
func isASCIIDigit(c rune) bool { return c >= '0' && c <= '9' }

// 百分号编码集合：只有码点 < 0x80 的字符要查表，非 ASCII 一律编码。
func inC0(c rune) bool { return c < 0x20 || c > 0x7e }
func inQuery(c rune) bool {
	return inC0(c) || c == ' ' || c == '"' || c == '#' || c == '<' || c == '>'
}
func inSpecialQuery(c rune) bool { return inQuery(c) || c == '\'' }
func inPath(c rune) bool {
	return inQuery(c) || c == '?' || c == '`' || c == '{' || c == '}'
}

func encode(sb *strings.Builder, c rune, in func(rune) bool) {
	if !in(c) {
		sb.WriteRune(c)
		return
	}
	var buf [utf8.UTFMax]byte
	n := utf8.EncodeRune(buf[:], c)
	for _, b := range buf[:n] {
		sb.WriteByte('%')
		sb.WriteByte("0123456789ABCDEF"[b>>4])
		sb.WriteByte("0123456789ABCDEF"[b&15])
	}
}

func isWindowsDriveLetter(s string) bool {
	return len(s) == 2 && isASCIIAlpha(rune(s[0])) && (s[1] == ':' || s[1] == '|')
}

func isNormalizedWindowsDriveLetter(s string) bool {
	return len(s) == 2 && isASCIIAlpha(rune(s[0])) && s[1] == ':'
}

func isSingleDot(s string) bool { return s == "." || strings.EqualFold(s, "%2e") }
func isDoubleDot(s string) bool {
	switch strings.ToLower(s) {
	case "..", ".%2e", "%2e.", "%2e%2e":
		return true
	}
	return false
}

// Parse 解析一个绝对 URL。
func Parse(input string) (*URL, error) {
	// 去掉首尾的 C0 控制字符和空格，再去掉所有 Tab 与换行。
	input = strings.TrimFunc(input, func(r rune) bool { return r <= 0x20 })
	input = strings.Map(func(r rune) rune {
		if r == '\t' || r == '\n' || r == '\r' {
			return -1
		}
		return r
	}, input)
	in := []rune(input)

	var (
		u        = &URL{}
		st       = schemeStart
		buf      strings.Builder
		atSign   bool
		pwSeen   bool
		inBrack  bool
		segments []string
		special  bool
		pathBuf  strings.Builder
	)
	eof := rune(-1)
	at := func(i int) rune {
		if i < 0 || i >= len(in) {
			return eof
		}
		return in[i]
	}
	remainingStarts := func(i int, s string) bool {
		for k, r := range s {
			if at(i+1+k) != r {
				return false
			}
		}
		return true
	}
	opaque := false
	// url crate 在“主机为空”的 file URL（file:///C|/x）里把后面的第一个 / 当成一个空段，
	// 于是紧跟着的盘符不再是路径的第一段，不会被规范成 C:。标准会规范；Rust 不规范，照 Rust。
	skipDrive := false
	var query strings.Builder

	for p := 0; ; p++ {
		c := at(p)
		switch st {
		case schemeStart:
			if isASCIIAlpha(c) {
				buf.WriteRune(c | 0x20)
				st = schemeSt
			} else {
				return nil, ErrInvalid
			}
		case schemeSt:
			switch {
			case isASCIIAlpha(c) || isASCIIDigit(c) || c == '+' || c == '-' || c == '.':
				if c >= 'A' && c <= 'Z' {
					c |= 0x20
				}
				buf.WriteRune(c)
			case c == ':':
				u.Scheme = buf.String()
				special = isSpecial(u.Scheme)
				buf.Reset()
				switch {
				case u.Scheme == "file":
					st = file
				case special:
					st = specialAuthoritySlashes
				case remainingStarts(p, "/"):
					st = pathOrAuthority
					p++
				default:
					opaque = true
					st = opaquePath
				}
			default:
				return nil, ErrInvalid // 没有基准 URL
			}
		case specialAuthoritySlashes:
			if c == '/' && remainingStarts(p, "/") {
				p++
			} else {
				p--
			}
			st = specialAuthorityIgnoreSlashes
		case specialAuthorityIgnoreSlashes:
			if c != '/' && c != '\\' {
				st = authority
				p--
			}
		case pathOrAuthority:
			if c == '/' {
				st = authority
			} else {
				st = pathSt
				p--
			}
		case authority:
			if c == '@' {
				// 凭据只影响序列化，不影响路径与查询；成功与否只看 @ 之后有没有主机。这里只数用户名与密码各有几个字符，
				// 规则同标准：第一个 : 之前是用户名、之后是密码，第二次 @ 之前补一个 %40。
				cred := buf.String()
				if atSign {
					cred = "%40" + cred
				}
				for _, r := range cred {
					switch {
					case r == ':' && !pwSeen:
						pwSeen = true
					case pwSeen:
						u.passLen++
					default:
						u.userLen++
					}
				}
				atSign = true
				buf.Reset()
				continue
			}
			if c == eof || c == '/' || c == '?' || c == '#' || special && c == '\\' {
				// buf 里是最后一个 @ 之后的内容（遇到 @ 就清空）。
				if atSign && buf.Len() == 0 {
					return nil, ErrInvalid
				}
				p -= len([]rune(buf.String())) + 1
				buf.Reset()
				st = host
				continue
			}
			buf.WriteRune(c)
		case host:
			if c == ':' && !inBrack {
				if buf.Len() == 0 {
					return nil, ErrInvalid
				}
				h, err := parseHost(buf.String(), !special)
				if err != nil {
					return nil, err
				}
				u.host, u.hasHost = h, h != ""
				buf.Reset()
				st = port
			} else if c == eof || c == '/' || c == '?' || c == '#' || special && c == '\\' {
				p--
				if special && buf.Len() == 0 {
					return nil, ErrInvalid
				}
				h, err := parseHost(buf.String(), !special)
				if err != nil {
					return nil, err
				}
				u.host, u.hasHost = h, h != ""
				buf.Reset()
				st = pathStart
			} else {
				if c == '[' {
					inBrack = true
				}
				if c == ']' {
					inBrack = false
				}
				buf.WriteRune(c)
			}
		case port:
			switch {
			case isASCIIDigit(c):
				buf.WriteRune(c)
			case c == eof || c == '/' || c == '?' || c == '#' || c == '\\': // url crate：非特殊协议的端口也以 \ 结束（标准会判失败）
				if buf.Len() > 0 {
					n, err := strconv.ParseUint(buf.String(), 10, 64)
					if err != nil || n > 65535 {
						return nil, ErrInvalid
					}
					if d, ok := defaultPorts[u.Scheme]; !ok || d != int(n) {
						u.port, u.hasPort = int(n), true
					}
					buf.Reset()
				}
				st = pathStart
				p--
			default:
				return nil, ErrInvalid
			}
		case file:
			if c == '/' || c == '\\' {
				st = fileSlash
			} else {
				st = pathSt
				p--
			}
		case fileSlash:
			if c == '/' || c == '\\' {
				st = fileHost
			} else {
				st = pathSt
				p--
			}
		case fileHost:
			if c == eof || c == '/' || c == '\\' || c == '?' || c == '#' {
				p--
				switch s := buf.String(); {
				case isWindowsDriveLetter(s):
					st = pathSt // buf 留给路径状态
				case s == "":
					skipDrive = c == '/' || c == '\\'
					st = pathStart
				default:
					h, err := parseHost(s, false)
					if err != nil {
						return nil, err
					}
					skipDrive = h == "localhost" && (c == '/' || c == '\\')
					if h == "localhost" {
						h = ""
					}
					u.host, u.hasHost = h, h != ""
					buf.Reset()
					st = pathStart
				}
			} else {
				buf.WriteRune(c)
			}
		case pathStart:
			switch {
			case special:
				st = pathSt
				if c != '/' && c != '\\' {
					p--
				}
			case c == '?':
				st = querySt
			case c == '#':
				st = fragmentSt
			case c != eof:
				st = pathSt
				if c != '/' {
					p--
				}
			}
		case pathSt:
			if c == eof || c == '/' || special && c == '\\' || c == '?' || c == '#' {
				seg := buf.String()
				slash := c == '/' || special && c == '\\'
				switch {
				case isDoubleDot(seg):
					if !(u.Scheme == "file" && len(segments) == 1 && isNormalizedWindowsDriveLetter(segments[0])) && len(segments) > 0 {
						segments = segments[:len(segments)-1]
					}
					if !slash {
						segments = append(segments, "")
					}
				case isSingleDot(seg) && !slash:
					segments = append(segments, "")
				case !isSingleDot(seg):
					if u.Scheme == "file" && len(segments) == 0 && isWindowsDriveLetter(seg) && !skipDrive {
						seg = seg[:1] + ":"
						u.host, u.hasHost = "", false // 标准：file URL 的第一段是盘符时，主机清空
					}
					segments = append(segments, seg)
				}
				skipDrive = false
				if u.Scheme == "file" && (c == eof || c == '?' || c == '#') {
					for len(segments) > 1 && segments[0] == "" {
						segments = segments[1:]
					}
				}
				buf.Reset()
				if c == '?' {
					st = querySt
				} else if c == '#' {
					st = fragmentSt
				}
			} else {
				encode(&buf, c, inPath)
			}
		case opaquePath:
			switch c {
			case '?':
				st = querySt
			case '#':
				st = fragmentSt
			case eof:
			default:
				encode(&pathBuf, c, inC0)
			}
		case querySt:
			if c == eof || c == '#' {
				u.hasQuery = true
				u.query = query.String()
				if c == '#' {
					st = fragmentSt
				}
			} else {
				if special {
					encode(&query, c, inSpecialQuery)
				} else {
					encode(&query, c, inQuery)
				}
			}
		case fragmentSt:
			u.hasFragmnt = true
			// 片段不影响结果，后面的字符都不会让解析失败。
			p = len(in)
		}
		// 一轮之后指针（可能已被回退）指到 EOF 才结束；否则前进一格。
		if p >= len(in) {
			break
		}
	}
	if opaque {
		u.path = pathBuf.String()
	} else if len(segments) > 0 {
		u.path = "/" + strings.Join(segments, "/")
	}
	return u, nil
}

// parseHost 校验主机并返回 url crate 的序列化形式（Url::host_str）。
func parseHost(input string, opaque bool) (string, error) {
	if strings.HasPrefix(input, "[") {
		if !strings.HasSuffix(input, "]") {
			return "", ErrInvalid
		}
		addr, ok := parseIPv6(input[1 : len(input)-1])
		if !ok {
			return "", ErrInvalid
		}
		return "[" + serializeIPv6(addr) + "]", nil
	}
	if opaque {
		if strings.ContainsAny(input, "\x00\t\n\r #/:<>?@[\\]^|") {
			return "", ErrInvalid
		}
		var sb strings.Builder
		for _, r := range input {
			encode(&sb, r, inC0)
		}
		return sb.String(), nil
	}
	domain := percentDecode(input)
	ascii, err := toASCII(domain)
	if err != nil || ascii == "" {
		return "", ErrInvalid
	}
	for i := 0; i < len(ascii); i++ {
		b := ascii[i]
		if b <= 0x20 || b == 0x7f || strings.IndexByte("#%/:<>?@[\\]^|", b) >= 0 {
			return "", ErrInvalid
		}
	}
	if endsInANumber(ascii) {
		v, ok := parseIPv4(ascii)
		if !ok {
			return "", ErrInvalid
		}
		return fmt.Sprintf("%d.%d.%d.%d", v>>24, v>>16&0xff, v>>8&0xff, v&0xff), nil
	}
	return ascii, nil
}

func percentDecode(s string) string {
	if !strings.Contains(s, "%") {
		return s
	}
	var out []byte
	for i := 0; i < len(s); i++ {
		if s[i] == '%' && isHex(s, i+1) && isHex(s, i+2) {
			out = append(out, unhex(s[i+1])<<4|unhex(s[i+2]))
			i += 2
			continue
		}
		out = append(out, s[i])
	}
	return string(out)
}

func isHex(s string, i int) bool {
	if i >= len(s) {
		return false
	}
	c := s[i]
	return c >= '0' && c <= '9' || c >= 'a' && c <= 'f' || c >= 'A' && c <= 'F'
}

func unhex(c byte) byte {
	switch {
	case c >= '0' && c <= '9':
		return c - '0'
	case c >= 'a' && c <= 'f':
		return c - 'a' + 10
	}
	return c - 'A' + 10
}

var domainProfile = idna.New(
	idna.MapForLookup(), idna.BidiRule(), idna.CheckJoiners(true), idna.StrictDomainName(false),
	idna.Transitional(false), idna.VerifyDNSLength(false), idna.CheckHyphens(false),
)

func toASCII(domain string) (string, error) {
	// 全 ASCII 的域名不走 IDNA 的映射：只做小写（UTS 46 对 ASCII 字母的映射就是小写）。
	// 但 xn-- 标签仍要按 punycode 校验，所以含 "xn--" 时走完整流程。
	ascii := true
	for i := 0; i < len(domain); i++ {
		if domain[i] >= 0x80 {
			ascii = false
			break
		}
	}
	if ascii && !strings.Contains(strings.ToLower(domain), "xn--") {
		return strings.ToLower(domain), nil
	}
	if !utf8.ValidString(domain) {
		domain = strings.ToValidUTF8(domain, "�")
	}
	if err := punycodePrecondition(domain); err != nil {
		return "", err
	}
	return domainProfile.ToASCII(domain)
}

// mapOnlyProfile 只用来取 UTS 46 的映射结果（小写、NFC、忽略的码点、全角转半角等）。
var mapOnlyProfile = idna.New(idna.MapForLookup(), idna.Transitional(false), idna.CheckHyphens(false), idna.StrictDomainName(false))

// punycodePrecondition 复刻 idna 1.1 在映射之后、解 punycode 之前的检查（uts46.rs 的 xn-- 分支）：
// 映射后以 "xn--" 开头的标签，前缀后面不能有非 ASCII 字符，最后一个字符不能是 '-'（含 "xn--" 本身）。
// x/net 对这两种输入都放行（"xn--é-" 转成 xn--9ca，"xn--" 变成空标签），Rust 拒绝，所以这里补上。
// 映射是逐码点的，按原串的点号（含 U+3002、U+FF0E、U+FF61）切开，每段单独映射；
// 前面垫一个 z，避免映射函数自己去解 xn-- 标签。
func punycodePrecondition(domain string) error {
	start := 0
	check := func(label string) error {
		mapped, _ := mapOnlyProfile.ToUnicode("z" + label)
		mapped = strings.TrimPrefix(mapped, "z")
		if !strings.HasPrefix(mapped, "xn--") {
			return nil
		}
		for _, r := range mapped[4:] {
			if r >= 0x80 {
				return fmt.Errorf("idna: invalid label %q", mapped)
			}
		}
		if strings.HasSuffix(mapped, "-") {
			return fmt.Errorf("idna: invalid label %q", mapped)
		}
		return nil
	}
	for i, r := range domain {
		if r == '.' || r == '\u3002' || r == '\uff0e' || r == '\uff61' {
			if err := check(domain[start:i]); err != nil {
				return err
			}
			start = i + utf8.RuneLen(r)
		}
	}
	return check(domain[start:])
}

func endsInANumber(s string) bool {
	parts := strings.Split(s, ".")
	if parts[len(parts)-1] == "" {
		if len(parts) == 1 {
			return false
		}
		parts = parts[:len(parts)-1]
	}
	last := parts[len(parts)-1]
	if last != "" {
		allDigits := true
		for i := 0; i < len(last); i++ {
			if last[i] < '0' || last[i] > '9' {
				allDigits = false
				break
			}
		}
		if allDigits {
			return true
		}
	}
	_, ok := ipv4Number(last)
	return ok
}

// ipv4Number 返回数值；ok 为 false 表示不是合法数字，溢出 u32 时 ok 为 true 且值为 -1。
func ipv4Number(s string) (int64, bool) {
	if s == "" {
		return 0, false
	}
	base := 10
	switch {
	case strings.HasPrefix(s, "0x") || strings.HasPrefix(s, "0X"):
		s, base = s[2:], 16
	case len(s) >= 2 && s[0] == '0':
		s, base = s[1:], 8
	}
	if s == "" {
		return 0, true
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		ok := c >= '0' && c <= '9' && (base != 8 || c <= '7') || base == 16 && (c >= 'a' && c <= 'f' || c >= 'A' && c <= 'F')
		if !ok {
			return 0, false
		}
	}
	n, err := strconv.ParseUint(s, base, 64)
	if err != nil || n > 0xffffffff {
		return -1, true
	}
	return int64(n), true
}

func parseIPv4(s string) (uint32, bool) {
	parts := strings.Split(s, ".")
	if parts[len(parts)-1] == "" {
		parts = parts[:len(parts)-1]
	}
	if len(parts) > 4 || len(parts) == 0 {
		return 0, false
	}
	nums := make([]int64, len(parts))
	for i, p := range parts {
		n, ok := ipv4Number(p)
		if !ok || n < 0 {
			return 0, false
		}
		nums[i] = n
	}
	last := nums[len(nums)-1]
	if last > 0xffffffff>>(8*uint(len(nums)-1)) {
		return 0, false
	}
	for _, n := range nums[:len(nums)-1] {
		if n > 255 {
			return 0, false
		}
	}
	v := uint64(last)
	for i, n := range nums[:len(nums)-1] {
		v += uint64(n) << (8 * uint(3-i))
	}
	return uint32(v), true
}

func parseIPv6(s string) ([8]uint16, bool) {
	var addr [8]uint16
	in := []byte(s)
	at := func(i int) int {
		if i < len(in) {
			return int(in[i])
		}
		return -1
	}
	hexVal := func(c int) int {
		switch {
		case c >= '0' && c <= '9':
			return c - '0'
		case c >= 'a' && c <= 'f':
			return c - 'a' + 10
		case c >= 'A' && c <= 'F':
			return c - 'A' + 10
		}
		return -1
	}
	isDigit := func(c int) bool { return c >= '0' && c <= '9' }
	piece, compress, p := 0, -1, 0
	if at(p) == ':' {
		if at(p+1) != ':' {
			return addr, false
		}
		p += 2
		piece++
		compress = piece
	}
loop:
	for at(p) != -1 {
		if piece == 8 {
			return addr, false
		}
		if at(p) == ':' {
			if compress != -1 {
				return addr, false
			}
			p++
			piece++
			compress = piece
			continue
		}
		value, length := 0, 0
		for length < 4 && hexVal(at(p)) >= 0 {
			value = value*16 + hexVal(at(p))
			p++
			length++
		}
		switch {
		case at(p) == '.':
			if length == 0 {
				return addr, false
			}
			p -= length
			if piece > 6 {
				return addr, false
			}
			seen := 0
			for at(p) != -1 {
				if seen > 0 {
					if at(p) == '.' && seen < 4 {
						p++
					} else {
						return addr, false
					}
				}
				if !isDigit(at(p)) {
					return addr, false
				}
				v := -1
				for isDigit(at(p)) {
					d := at(p) - '0'
					switch {
					case v == -1:
						v = d
					case v == 0:
						return addr, false
					default:
						v = v*10 + d
					}
					if v > 255 {
						return addr, false
					}
					p++
				}
				addr[piece] = addr[piece]*0x100 + uint16(v)
				seen++
				if seen == 2 || seen == 4 {
					piece++
				}
			}
			if seen != 4 {
				return addr, false
			}
			break loop
		case at(p) == ':':
			p++
			if at(p) == -1 {
				return addr, false
			}
		case at(p) != -1:
			return addr, false
		}
		addr[piece] = uint16(value)
		piece++
	}
	switch {
	case compress != -1:
		swaps := piece - compress
		piece = 7
		for piece != 0 && swaps > 0 {
			addr[piece], addr[compress+swaps-1] = addr[compress+swaps-1], addr[piece]
			piece--
			swaps--
		}
	case piece != 8:
		return addr, false
	}
	return addr, true
}

// serializeIPv6 是标准的 IPv6 序列化：最长（且最靠前）的全零段压缩成 ::，长度 1 的不压缩。
func serializeIPv6(a [8]uint16) string {
	best, bestLen := -1, 0
	for i := 0; i < 8; {
		if a[i] != 0 {
			i++
			continue
		}
		j := i
		for j < 8 && a[j] == 0 {
			j++
		}
		if j-i > bestLen {
			best, bestLen = i, j-i
		}
		i = j
	}
	if bestLen < 2 {
		best = -1
	}
	var sb strings.Builder
	skip := false
	for i := 0; i < 8; i++ {
		if skip && a[i] == 0 {
			continue
		}
		skip = false
		if best == i {
			if i == 0 {
				sb.WriteString("::")
			} else {
				sb.WriteString(":")
			}
			skip = true
			continue
		}
		sb.WriteString(strconv.FormatUint(uint64(a[i]), 16))
		if i != 7 {
			sb.WriteString(":")
		}
	}
	return sb.String()
}
