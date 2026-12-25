package assets

// 这个文件是 Rust 标准库 std::net 的 Ipv4Addr / Ipv6Addr::from_str（core::net::parser）的移植。
// Go 的 net/netip 与它不同：netip 接受 IPv6 区域（fe80::1%eth0）、对 IPv4 前导零和 IPv4 内嵌的规则也不一样，
// 而资产校验的“是不是 IPv6”必须和 Rust 逐位一致。

// ipParser 对应 core::net::parser::Parser：在字节上读，失败的读取不消耗输入（read_atomically）。
type ipParser struct {
	b []byte
}

// atomically 运行 f；f 返回 false 时恢复读取位置。
func (p *ipParser) atomically(f func() bool) bool {
	saved := p.b
	if f() {
		return true
	}
	p.b = saved
	return false
}

func (p *ipParser) readGivenChar(c byte) bool {
	return p.atomically(func() bool {
		if len(p.b) == 0 || p.b[0] != c {
			return false
		}
		p.b = p.b[1:]
		return true
	})
}

// separator 对应 read_separator：index > 0 时先读分隔符，再运行 f。
func (p *ipParser) separator(sep byte, index int, f func() bool) bool {
	return p.atomically(func() bool {
		if index > 0 && !p.readGivenChar(sep) {
			return false
		}
		return f()
	})
}

func digitOf(c byte, radix uint32) (uint32, bool) {
	var d uint32
	switch {
	case c >= '0' && c <= '9':
		d = uint32(c - '0')
	case c >= 'a' && c <= 'z':
		d = uint32(c-'a') + 10
	case c >= 'A' && c <= 'Z':
		d = uint32(c-'A') + 10
	default:
		return 0, false
	}
	return d, d < radix
}

// number 对应 read_number。max 是 u8（IPv4 的各段）或 u16（IPv6 的各组）的上限，溢出时读取失败；
// maxDigits 超限同样失败；allowZeroPrefix 为 false 时拒绝 "01" 这样的前导零。
func (p *ipParser) number(radix uint32, maxDigits int, allowZeroPrefix bool, limit uint32) (uint32, bool) {
	var result uint32
	ok := p.atomically(func() bool {
		var count int
		hasLeadingZero := len(p.b) > 0 && p.b[0] == '0'
		for len(p.b) > 0 {
			d, isDigit := digitOf(p.b[0], radix)
			if !isDigit {
				break
			}
			if result > limit/radix || result*radix > limit-d {
				return false
			}
			result = result*radix + d
			p.b = p.b[1:]
			count++
			if count > maxDigits {
				return false
			}
		}
		switch {
		case count == 0:
			return false
		case !allowZeroPrefix && hasLeadingZero && count > 1:
			return false
		}
		return true
	})
	return result, ok
}

// ipv4 对应 read_ipv4_addr。
func (p *ipParser) ipv4() (out [4]byte, ok bool) {
	ok = p.atomically(func() bool {
		for i := range out {
			var v uint32
			if !p.separator('.', i, func() bool {
				n, ok := p.number(10, 3, false, 0xff)
				v = n
				return ok
			}) {
				return false
			}
			out[i] = byte(v)
		}
		return true
	})
	return out, ok
}

// groups 对应 read_ipv6_addr 里的 read_groups：返回读到的组数，以及末尾是否内嵌了 IPv4。
func (p *ipParser) groups(slots []uint16) (n int, v4 bool) {
	limit := len(slots)
	for i := range slots {
		// 末尾内嵌的 IPv4 至少要剩两组的位置。
		if i < limit-1 {
			var a [4]byte
			if p.separator(':', i, func() bool {
				x, ok := p.ipv4()
				a = x
				return ok
			}) {
				slots[i] = uint16(a[0])<<8 | uint16(a[1])
				slots[i+1] = uint16(a[2])<<8 | uint16(a[3])
				return i + 2, true
			}
		}
		var g uint32
		if !p.separator(':', i, func() bool {
			x, ok := p.number(16, 4, true, 0xffff)
			g = x
			return ok
		}) {
			return i, false
		}
		slots[i] = uint16(g)
	}
	return limit, false
}

func (p *ipParser) ipv6() (out [8]uint16, ok bool) {
	ok = p.atomically(func() bool {
		var head [8]uint16
		headSize, headV4 := p.groups(head[:])
		if headSize == 8 {
			out = head
			return true
		}
		// `::` 之前不允许 IPv4。
		if headV4 {
			return false
		}
		if !p.readGivenChar(':') || !p.readGivenChar(':') {
			return false
		}
		// `::` 至少代表一组零，所以后半最多 7 组。
		var tail [7]uint16
		limit := 8 - (headSize + 1)
		tailSize, _ := p.groups(tail[:limit])
		copy(head[8-tailSize:], tail[:tailSize])
		out = head
		return true
	})
	return out, ok
}

// IsValidIPv6 对应 Rust 的 `s.parse::<Ipv6Addr>().is_ok()`（调用方先 trim）。
func isRustIPv6(s string) bool {
	p := &ipParser{b: []byte(s)}
	if _, ok := p.ipv6(); !ok {
		return false
	}
	return len(p.b) == 0
}
