/*! Third-party licenses: ../THIRD_PARTY_NOTICES.txt */

// node_modules/.pnpm/preact@10.27.2/node_modules/preact/dist/preact.module.js
var n;
var l;
var u;
var t;
var i;
var r;
var o;
var e;
var f;
var c;
var s;
var a;
var h;
var p = {};
var v = [];
var y = /acit|ex(?:s|g|n|p|$)|rph|grid|ows|mnc|ntw|ine[ch]|zoo|^ord|itera/i;
var w = Array.isArray;
function d(n2, l3) {
  for (var u4 in l3) n2[u4] = l3[u4];
  return n2;
}
function g(n2) {
  n2 && n2.parentNode && n2.parentNode.removeChild(n2);
}
function _(l3, u4, t3) {
  var i4, r3, o3, e3 = {};
  for (o3 in u4) "key" == o3 ? i4 = u4[o3] : "ref" == o3 ? r3 = u4[o3] : e3[o3] = u4[o3];
  if (arguments.length > 2 && (e3.children = arguments.length > 3 ? n.call(arguments, 2) : t3), "function" == typeof l3 && null != l3.defaultProps) for (o3 in l3.defaultProps) void 0 === e3[o3] && (e3[o3] = l3.defaultProps[o3]);
  return m(l3, e3, i4, r3, null);
}
function m(n2, t3, i4, r3, o3) {
  var e3 = { type: n2, props: t3, key: i4, ref: r3, __k: null, __: null, __b: 0, __e: null, __c: null, constructor: void 0, __v: null == o3 ? ++u : o3, __i: -1, __u: 0 };
  return null == o3 && null != l.vnode && l.vnode(e3), e3;
}
function k(n2) {
  return n2.children;
}
function x(n2, l3) {
  this.props = n2, this.context = l3;
}
function S(n2, l3) {
  if (null == l3) return n2.__ ? S(n2.__, n2.__i + 1) : null;
  for (var u4; l3 < n2.__k.length; l3++) if (null != (u4 = n2.__k[l3]) && null != u4.__e) return u4.__e;
  return "function" == typeof n2.type ? S(n2) : null;
}
function C(n2) {
  var l3, u4;
  if (null != (n2 = n2.__) && null != n2.__c) {
    for (n2.__e = n2.__c.base = null, l3 = 0; l3 < n2.__k.length; l3++) if (null != (u4 = n2.__k[l3]) && null != u4.__e) {
      n2.__e = n2.__c.base = u4.__e;
      break;
    }
    return C(n2);
  }
}
function M(n2) {
  (!n2.__d && (n2.__d = true) && i.push(n2) && !$.__r++ || r != l.debounceRendering) && ((r = l.debounceRendering) || o)($);
}
function $() {
  for (var n2, u4, t3, r3, o3, f4, c3, s3 = 1; i.length; ) i.length > s3 && i.sort(e), n2 = i.shift(), s3 = i.length, n2.__d && (t3 = void 0, r3 = void 0, o3 = (r3 = (u4 = n2).__v).__e, f4 = [], c3 = [], u4.__P && ((t3 = d({}, r3)).__v = r3.__v + 1, l.vnode && l.vnode(t3), O(u4.__P, t3, r3, u4.__n, u4.__P.namespaceURI, 32 & r3.__u ? [o3] : null, f4, null == o3 ? S(r3) : o3, !!(32 & r3.__u), c3), t3.__v = r3.__v, t3.__.__k[t3.__i] = t3, N(f4, t3, c3), r3.__e = r3.__ = null, t3.__e != o3 && C(t3)));
  $.__r = 0;
}
function I(n2, l3, u4, t3, i4, r3, o3, e3, f4, c3, s3) {
  var a3, h3, y3, w3, d3, g2, _3, m3 = t3 && t3.__k || v, b = l3.length;
  for (f4 = P(u4, l3, m3, f4, b), a3 = 0; a3 < b; a3++) null != (y3 = u4.__k[a3]) && (h3 = -1 == y3.__i ? p : m3[y3.__i] || p, y3.__i = a3, g2 = O(n2, y3, h3, i4, r3, o3, e3, f4, c3, s3), w3 = y3.__e, y3.ref && h3.ref != y3.ref && (h3.ref && B(h3.ref, null, y3), s3.push(y3.ref, y3.__c || w3, y3)), null == d3 && null != w3 && (d3 = w3), (_3 = !!(4 & y3.__u)) || h3.__k === y3.__k ? f4 = A(y3, f4, n2, _3) : "function" == typeof y3.type && void 0 !== g2 ? f4 = g2 : w3 && (f4 = w3.nextSibling), y3.__u &= -7);
  return u4.__e = d3, f4;
}
function P(n2, l3, u4, t3, i4) {
  var r3, o3, e3, f4, c3, s3 = u4.length, a3 = s3, h3 = 0;
  for (n2.__k = new Array(i4), r3 = 0; r3 < i4; r3++) null != (o3 = l3[r3]) && "boolean" != typeof o3 && "function" != typeof o3 ? (f4 = r3 + h3, (o3 = n2.__k[r3] = "string" == typeof o3 || "number" == typeof o3 || "bigint" == typeof o3 || o3.constructor == String ? m(null, o3, null, null, null) : w(o3) ? m(k, { children: o3 }, null, null, null) : null == o3.constructor && o3.__b > 0 ? m(o3.type, o3.props, o3.key, o3.ref ? o3.ref : null, o3.__v) : o3).__ = n2, o3.__b = n2.__b + 1, e3 = null, -1 != (c3 = o3.__i = L(o3, u4, f4, a3)) && (a3--, (e3 = u4[c3]) && (e3.__u |= 2)), null == e3 || null == e3.__v ? (-1 == c3 && (i4 > s3 ? h3-- : i4 < s3 && h3++), "function" != typeof o3.type && (o3.__u |= 4)) : c3 != f4 && (c3 == f4 - 1 ? h3-- : c3 == f4 + 1 ? h3++ : (c3 > f4 ? h3-- : h3++, o3.__u |= 4))) : n2.__k[r3] = null;
  if (a3) for (r3 = 0; r3 < s3; r3++) null != (e3 = u4[r3]) && 0 == (2 & e3.__u) && (e3.__e == t3 && (t3 = S(e3)), D(e3, e3));
  return t3;
}
function A(n2, l3, u4, t3) {
  var i4, r3;
  if ("function" == typeof n2.type) {
    for (i4 = n2.__k, r3 = 0; i4 && r3 < i4.length; r3++) i4[r3] && (i4[r3].__ = n2, l3 = A(i4[r3], l3, u4, t3));
    return l3;
  }
  n2.__e != l3 && (t3 && (l3 && n2.type && !l3.parentNode && (l3 = S(n2)), u4.insertBefore(n2.__e, l3 || null)), l3 = n2.__e);
  do {
    l3 = l3 && l3.nextSibling;
  } while (null != l3 && 8 == l3.nodeType);
  return l3;
}
function L(n2, l3, u4, t3) {
  var i4, r3, o3, e3 = n2.key, f4 = n2.type, c3 = l3[u4], s3 = null != c3 && 0 == (2 & c3.__u);
  if (null === c3 && null == n2.key || s3 && e3 == c3.key && f4 == c3.type) return u4;
  if (t3 > (s3 ? 1 : 0)) {
    for (i4 = u4 - 1, r3 = u4 + 1; i4 >= 0 || r3 < l3.length; ) if (null != (c3 = l3[o3 = i4 >= 0 ? i4-- : r3++]) && 0 == (2 & c3.__u) && e3 == c3.key && f4 == c3.type) return o3;
  }
  return -1;
}
function T(n2, l3, u4) {
  "-" == l3[0] ? n2.setProperty(l3, null == u4 ? "" : u4) : n2[l3] = null == u4 ? "" : "number" != typeof u4 || y.test(l3) ? u4 : u4 + "px";
}
function j(n2, l3, u4, t3, i4) {
  var r3, o3;
  n: if ("style" == l3) if ("string" == typeof u4) n2.style.cssText = u4;
  else {
    if ("string" == typeof t3 && (n2.style.cssText = t3 = ""), t3) for (l3 in t3) u4 && l3 in u4 || T(n2.style, l3, "");
    if (u4) for (l3 in u4) t3 && u4[l3] == t3[l3] || T(n2.style, l3, u4[l3]);
  }
  else if ("o" == l3[0] && "n" == l3[1]) r3 = l3 != (l3 = l3.replace(f, "$1")), o3 = l3.toLowerCase(), l3 = o3 in n2 || "onFocusOut" == l3 || "onFocusIn" == l3 ? o3.slice(2) : l3.slice(2), n2.l || (n2.l = {}), n2.l[l3 + r3] = u4, u4 ? t3 ? u4.u = t3.u : (u4.u = c, n2.addEventListener(l3, r3 ? a : s, r3)) : n2.removeEventListener(l3, r3 ? a : s, r3);
  else {
    if ("http://www.w3.org/2000/svg" == i4) l3 = l3.replace(/xlink(H|:h)/, "h").replace(/sName$/, "s");
    else if ("width" != l3 && "height" != l3 && "href" != l3 && "list" != l3 && "form" != l3 && "tabIndex" != l3 && "download" != l3 && "rowSpan" != l3 && "colSpan" != l3 && "role" != l3 && "popover" != l3 && l3 in n2) try {
      n2[l3] = null == u4 ? "" : u4;
      break n;
    } catch (n3) {
    }
    "function" == typeof u4 || (null == u4 || false === u4 && "-" != l3[4] ? n2.removeAttribute(l3) : n2.setAttribute(l3, "popover" == l3 && 1 == u4 ? "" : u4));
  }
}
function F(n2) {
  return function(u4) {
    if (this.l) {
      var t3 = this.l[u4.type + n2];
      if (null == u4.t) u4.t = c++;
      else if (u4.t < t3.u) return;
      return t3(l.event ? l.event(u4) : u4);
    }
  };
}
function O(n2, u4, t3, i4, r3, o3, e3, f4, c3, s3) {
  var a3, h3, p3, v3, y3, _3, m3, b, S2, C3, M2, $2, P2, A3, H, L2, T3, j3 = u4.type;
  if (null != u4.constructor) return null;
  128 & t3.__u && (c3 = !!(32 & t3.__u), o3 = [f4 = u4.__e = t3.__e]), (a3 = l.__b) && a3(u4);
  n: if ("function" == typeof j3) try {
    if (b = u4.props, S2 = "prototype" in j3 && j3.prototype.render, C3 = (a3 = j3.contextType) && i4[a3.__c], M2 = a3 ? C3 ? C3.props.value : a3.__ : i4, t3.__c ? m3 = (h3 = u4.__c = t3.__c).__ = h3.__E : (S2 ? u4.__c = h3 = new j3(b, M2) : (u4.__c = h3 = new x(b, M2), h3.constructor = j3, h3.render = E), C3 && C3.sub(h3), h3.props = b, h3.state || (h3.state = {}), h3.context = M2, h3.__n = i4, p3 = h3.__d = true, h3.__h = [], h3._sb = []), S2 && null == h3.__s && (h3.__s = h3.state), S2 && null != j3.getDerivedStateFromProps && (h3.__s == h3.state && (h3.__s = d({}, h3.__s)), d(h3.__s, j3.getDerivedStateFromProps(b, h3.__s))), v3 = h3.props, y3 = h3.state, h3.__v = u4, p3) S2 && null == j3.getDerivedStateFromProps && null != h3.componentWillMount && h3.componentWillMount(), S2 && null != h3.componentDidMount && h3.__h.push(h3.componentDidMount);
    else {
      if (S2 && null == j3.getDerivedStateFromProps && b !== v3 && null != h3.componentWillReceiveProps && h3.componentWillReceiveProps(b, M2), !h3.__e && null != h3.shouldComponentUpdate && false === h3.shouldComponentUpdate(b, h3.__s, M2) || u4.__v == t3.__v) {
        for (u4.__v != t3.__v && (h3.props = b, h3.state = h3.__s, h3.__d = false), u4.__e = t3.__e, u4.__k = t3.__k, u4.__k.some(function(n3) {
          n3 && (n3.__ = u4);
        }), $2 = 0; $2 < h3._sb.length; $2++) h3.__h.push(h3._sb[$2]);
        h3._sb = [], h3.__h.length && e3.push(h3);
        break n;
      }
      null != h3.componentWillUpdate && h3.componentWillUpdate(b, h3.__s, M2), S2 && null != h3.componentDidUpdate && h3.__h.push(function() {
        h3.componentDidUpdate(v3, y3, _3);
      });
    }
    if (h3.context = M2, h3.props = b, h3.__P = n2, h3.__e = false, P2 = l.__r, A3 = 0, S2) {
      for (h3.state = h3.__s, h3.__d = false, P2 && P2(u4), a3 = h3.render(h3.props, h3.state, h3.context), H = 0; H < h3._sb.length; H++) h3.__h.push(h3._sb[H]);
      h3._sb = [];
    } else do {
      h3.__d = false, P2 && P2(u4), a3 = h3.render(h3.props, h3.state, h3.context), h3.state = h3.__s;
    } while (h3.__d && ++A3 < 25);
    h3.state = h3.__s, null != h3.getChildContext && (i4 = d(d({}, i4), h3.getChildContext())), S2 && !p3 && null != h3.getSnapshotBeforeUpdate && (_3 = h3.getSnapshotBeforeUpdate(v3, y3)), L2 = a3, null != a3 && a3.type === k && null == a3.key && (L2 = V(a3.props.children)), f4 = I(n2, w(L2) ? L2 : [L2], u4, t3, i4, r3, o3, e3, f4, c3, s3), h3.base = u4.__e, u4.__u &= -161, h3.__h.length && e3.push(h3), m3 && (h3.__E = h3.__ = null);
  } catch (n3) {
    if (u4.__v = null, c3 || null != o3) if (n3.then) {
      for (u4.__u |= c3 ? 160 : 128; f4 && 8 == f4.nodeType && f4.nextSibling; ) f4 = f4.nextSibling;
      o3[o3.indexOf(f4)] = null, u4.__e = f4;
    } else {
      for (T3 = o3.length; T3--; ) g(o3[T3]);
      z(u4);
    }
    else u4.__e = t3.__e, u4.__k = t3.__k, n3.then || z(u4);
    l.__e(n3, u4, t3);
  }
  else null == o3 && u4.__v == t3.__v ? (u4.__k = t3.__k, u4.__e = t3.__e) : f4 = u4.__e = q(t3.__e, u4, t3, i4, r3, o3, e3, c3, s3);
  return (a3 = l.diffed) && a3(u4), 128 & u4.__u ? void 0 : f4;
}
function z(n2) {
  n2 && n2.__c && (n2.__c.__e = true), n2 && n2.__k && n2.__k.forEach(z);
}
function N(n2, u4, t3) {
  for (var i4 = 0; i4 < t3.length; i4++) B(t3[i4], t3[++i4], t3[++i4]);
  l.__c && l.__c(u4, n2), n2.some(function(u5) {
    try {
      n2 = u5.__h, u5.__h = [], n2.some(function(n3) {
        n3.call(u5);
      });
    } catch (n3) {
      l.__e(n3, u5.__v);
    }
  });
}
function V(n2) {
  return "object" != typeof n2 || null == n2 || n2.__b && n2.__b > 0 ? n2 : w(n2) ? n2.map(V) : d({}, n2);
}
function q(u4, t3, i4, r3, o3, e3, f4, c3, s3) {
  var a3, h3, v3, y3, d3, _3, m3, b = i4.props, k3 = t3.props, x3 = t3.type;
  if ("svg" == x3 ? o3 = "http://www.w3.org/2000/svg" : "math" == x3 ? o3 = "http://www.w3.org/1998/Math/MathML" : o3 || (o3 = "http://www.w3.org/1999/xhtml"), null != e3) {
    for (a3 = 0; a3 < e3.length; a3++) if ((d3 = e3[a3]) && "setAttribute" in d3 == !!x3 && (x3 ? d3.localName == x3 : 3 == d3.nodeType)) {
      u4 = d3, e3[a3] = null;
      break;
    }
  }
  if (null == u4) {
    if (null == x3) return document.createTextNode(k3);
    u4 = document.createElementNS(o3, x3, k3.is && k3), c3 && (l.__m && l.__m(t3, e3), c3 = false), e3 = null;
  }
  if (null == x3) b === k3 || c3 && u4.data == k3 || (u4.data = k3);
  else {
    if (e3 = e3 && n.call(u4.childNodes), b = i4.props || p, !c3 && null != e3) for (b = {}, a3 = 0; a3 < u4.attributes.length; a3++) b[(d3 = u4.attributes[a3]).name] = d3.value;
    for (a3 in b) if (d3 = b[a3], "children" == a3) ;
    else if ("dangerouslySetInnerHTML" == a3) v3 = d3;
    else if (!(a3 in k3)) {
      if ("value" == a3 && "defaultValue" in k3 || "checked" == a3 && "defaultChecked" in k3) continue;
      j(u4, a3, null, d3, o3);
    }
    for (a3 in k3) d3 = k3[a3], "children" == a3 ? y3 = d3 : "dangerouslySetInnerHTML" == a3 ? h3 = d3 : "value" == a3 ? _3 = d3 : "checked" == a3 ? m3 = d3 : c3 && "function" != typeof d3 || b[a3] === d3 || j(u4, a3, d3, b[a3], o3);
    if (h3) c3 || v3 && (h3.__html == v3.__html || h3.__html == u4.innerHTML) || (u4.innerHTML = h3.__html), t3.__k = [];
    else if (v3 && (u4.innerHTML = ""), I("template" == t3.type ? u4.content : u4, w(y3) ? y3 : [y3], t3, i4, r3, "foreignObject" == x3 ? "http://www.w3.org/1999/xhtml" : o3, e3, f4, e3 ? e3[0] : i4.__k && S(i4, 0), c3, s3), null != e3) for (a3 = e3.length; a3--; ) g(e3[a3]);
    c3 || (a3 = "value", "progress" == x3 && null == _3 ? u4.removeAttribute("value") : null != _3 && (_3 !== u4[a3] || "progress" == x3 && !_3 || "option" == x3 && _3 != b[a3]) && j(u4, a3, _3, b[a3], o3), a3 = "checked", null != m3 && m3 != u4[a3] && j(u4, a3, m3, b[a3], o3));
  }
  return u4;
}
function B(n2, u4, t3) {
  try {
    if ("function" == typeof n2) {
      var i4 = "function" == typeof n2.__u;
      i4 && n2.__u(), i4 && null == u4 || (n2.__u = n2(u4));
    } else n2.current = u4;
  } catch (n3) {
    l.__e(n3, t3);
  }
}
function D(n2, u4, t3) {
  var i4, r3;
  if (l.unmount && l.unmount(n2), (i4 = n2.ref) && (i4.current && i4.current != n2.__e || B(i4, null, u4)), null != (i4 = n2.__c)) {
    if (i4.componentWillUnmount) try {
      i4.componentWillUnmount();
    } catch (n3) {
      l.__e(n3, u4);
    }
    i4.base = i4.__P = null;
  }
  if (i4 = n2.__k) for (r3 = 0; r3 < i4.length; r3++) i4[r3] && D(i4[r3], u4, t3 || "function" != typeof n2.type);
  t3 || g(n2.__e), n2.__c = n2.__ = n2.__e = void 0;
}
function E(n2, l3, u4) {
  return this.constructor(n2, u4);
}
function G(u4, t3, i4) {
  var r3, o3, e3, f4;
  t3 == document && (t3 = document.documentElement), l.__ && l.__(u4, t3), o3 = (r3 = "function" == typeof i4) ? null : i4 && i4.__k || t3.__k, e3 = [], f4 = [], O(t3, u4 = (!r3 && i4 || t3).__k = _(k, null, [u4]), o3 || p, p, t3.namespaceURI, !r3 && i4 ? [i4] : o3 ? null : t3.firstChild ? n.call(t3.childNodes) : null, e3, !r3 && i4 ? i4 : o3 ? o3.__e : t3.firstChild, r3, f4), N(e3, u4, f4);
}
function Q(n2) {
  function l3(n3) {
    var u4, t3;
    return this.getChildContext || (u4 = /* @__PURE__ */ new Set(), (t3 = {})[l3.__c] = this, this.getChildContext = function() {
      return t3;
    }, this.componentWillUnmount = function() {
      u4 = null;
    }, this.shouldComponentUpdate = function(n4) {
      this.props.value != n4.value && u4.forEach(function(n5) {
        n5.__e = true, M(n5);
      });
    }, this.sub = function(n4) {
      u4.add(n4);
      var l4 = n4.componentWillUnmount;
      n4.componentWillUnmount = function() {
        u4 && u4.delete(n4), l4 && l4.call(n4);
      };
    }), n3.children;
  }
  return l3.__c = "__cC" + h++, l3.__ = n2, l3.Provider = l3.__l = (l3.Consumer = function(n3, l4) {
    return n3.children(l4);
  }).contextType = l3, l3;
}
n = v.slice, l = { __e: function(n2, l3, u4, t3) {
  for (var i4, r3, o3; l3 = l3.__; ) if ((i4 = l3.__c) && !i4.__) try {
    if ((r3 = i4.constructor) && null != r3.getDerivedStateFromError && (i4.setState(r3.getDerivedStateFromError(n2)), o3 = i4.__d), null != i4.componentDidCatch && (i4.componentDidCatch(n2, t3 || {}), o3 = i4.__d), o3) return i4.__E = i4;
  } catch (l4) {
    n2 = l4;
  }
  throw n2;
} }, u = 0, t = function(n2) {
  return null != n2 && null == n2.constructor;
}, x.prototype.setState = function(n2, l3) {
  var u4;
  u4 = null != this.__s && this.__s != this.state ? this.__s : this.__s = d({}, this.state), "function" == typeof n2 && (n2 = n2(d({}, u4), this.props)), n2 && d(u4, n2), null != n2 && this.__v && (l3 && this._sb.push(l3), M(this));
}, x.prototype.forceUpdate = function(n2) {
  this.__v && (this.__e = true, n2 && this.__h.push(n2), M(this));
}, x.prototype.render = k, i = [], o = "function" == typeof Promise ? Promise.prototype.then.bind(Promise.resolve()) : setTimeout, e = function(n2, l3) {
  return n2.__v.__b - l3.__v.__b;
}, $.__r = 0, f = /(PointerCapture)$|Capture$/i, c = 0, s = F(false), a = F(true), h = 0;

// node_modules/.pnpm/preact@10.27.2/node_modules/preact/hooks/dist/hooks.module.js
var t2;
var r2;
var u2;
var i2;
var o2 = 0;
var f2 = [];
var c2 = l;
var e2 = c2.__b;
var a2 = c2.__r;
var v2 = c2.diffed;
var l2 = c2.__c;
var m2 = c2.unmount;
var s2 = c2.__;
function p2(n2, t3) {
  c2.__h && c2.__h(r2, n2, o2 || t3), o2 = 0;
  var u4 = r2.__H || (r2.__H = { __: [], __h: [] });
  return n2 >= u4.__.length && u4.__.push({}), u4.__[n2];
}
function d2(n2) {
  return o2 = 1, h2(D2, n2);
}
function h2(n2, u4, i4) {
  var o3 = p2(t2++, 2);
  if (o3.t = n2, !o3.__c && (o3.__ = [i4 ? i4(u4) : D2(void 0, u4), function(n3) {
    var t3 = o3.__N ? o3.__N[0] : o3.__[0], r3 = o3.t(t3, n3);
    t3 !== r3 && (o3.__N = [r3, o3.__[1]], o3.__c.setState({}));
  }], o3.__c = r2, !r2.__f)) {
    var f4 = function(n3, t3, r3) {
      if (!o3.__c.__H) return true;
      var u5 = o3.__c.__H.__.filter(function(n4) {
        return !!n4.__c;
      });
      if (u5.every(function(n4) {
        return !n4.__N;
      })) return !c3 || c3.call(this, n3, t3, r3);
      var i5 = o3.__c.props !== n3;
      return u5.forEach(function(n4) {
        if (n4.__N) {
          var t4 = n4.__[0];
          n4.__ = n4.__N, n4.__N = void 0, t4 !== n4.__[0] && (i5 = true);
        }
      }), c3 && c3.call(this, n3, t3, r3) || i5;
    };
    r2.__f = true;
    var c3 = r2.shouldComponentUpdate, e3 = r2.componentWillUpdate;
    r2.componentWillUpdate = function(n3, t3, r3) {
      if (this.__e) {
        var u5 = c3;
        c3 = void 0, f4(n3, t3, r3), c3 = u5;
      }
      e3 && e3.call(this, n3, t3, r3);
    }, r2.shouldComponentUpdate = f4;
  }
  return o3.__N || o3.__;
}
function y2(n2, u4) {
  var i4 = p2(t2++, 3);
  !c2.__s && C2(i4.__H, u4) && (i4.__ = n2, i4.u = u4, r2.__H.__h.push(i4));
}
function _2(n2, u4) {
  var i4 = p2(t2++, 4);
  !c2.__s && C2(i4.__H, u4) && (i4.__ = n2, i4.u = u4, r2.__h.push(i4));
}
function A2(n2) {
  return o2 = 5, T2(function() {
    return { current: n2 };
  }, []);
}
function T2(n2, r3) {
  var u4 = p2(t2++, 7);
  return C2(u4.__H, r3) && (u4.__ = n2(), u4.__H = r3, u4.__h = n2), u4.__;
}
function q2(n2, t3) {
  return o2 = 8, T2(function() {
    return n2;
  }, t3);
}
function x2(n2) {
  var u4 = r2.context[n2.__c], i4 = p2(t2++, 9);
  return i4.c = n2, u4 ? (null == i4.__ && (i4.__ = true, u4.sub(r2)), u4.props.value) : n2.__;
}
function j2() {
  for (var n2; n2 = f2.shift(); ) if (n2.__P && n2.__H) try {
    n2.__H.__h.forEach(z2), n2.__H.__h.forEach(B2), n2.__H.__h = [];
  } catch (t3) {
    n2.__H.__h = [], c2.__e(t3, n2.__v);
  }
}
c2.__b = function(n2) {
  r2 = null, e2 && e2(n2);
}, c2.__ = function(n2, t3) {
  n2 && t3.__k && t3.__k.__m && (n2.__m = t3.__k.__m), s2 && s2(n2, t3);
}, c2.__r = function(n2) {
  a2 && a2(n2), t2 = 0;
  var i4 = (r2 = n2.__c).__H;
  i4 && (u2 === r2 ? (i4.__h = [], r2.__h = [], i4.__.forEach(function(n3) {
    n3.__N && (n3.__ = n3.__N), n3.u = n3.__N = void 0;
  })) : (i4.__h.forEach(z2), i4.__h.forEach(B2), i4.__h = [], t2 = 0)), u2 = r2;
}, c2.diffed = function(n2) {
  v2 && v2(n2);
  var t3 = n2.__c;
  t3 && t3.__H && (t3.__H.__h.length && (1 !== f2.push(t3) && i2 === c2.requestAnimationFrame || ((i2 = c2.requestAnimationFrame) || w2)(j2)), t3.__H.__.forEach(function(n3) {
    n3.u && (n3.__H = n3.u), n3.u = void 0;
  })), u2 = r2 = null;
}, c2.__c = function(n2, t3) {
  t3.some(function(n3) {
    try {
      n3.__h.forEach(z2), n3.__h = n3.__h.filter(function(n4) {
        return !n4.__ || B2(n4);
      });
    } catch (r3) {
      t3.some(function(n4) {
        n4.__h && (n4.__h = []);
      }), t3 = [], c2.__e(r3, n3.__v);
    }
  }), l2 && l2(n2, t3);
}, c2.unmount = function(n2) {
  m2 && m2(n2);
  var t3, r3 = n2.__c;
  r3 && r3.__H && (r3.__H.__.forEach(function(n3) {
    try {
      z2(n3);
    } catch (n4) {
      t3 = n4;
    }
  }), r3.__H = void 0, t3 && c2.__e(t3, r3.__v));
};
var k2 = "function" == typeof requestAnimationFrame;
function w2(n2) {
  var t3, r3 = function() {
    clearTimeout(u4), k2 && cancelAnimationFrame(t3), setTimeout(n2);
  }, u4 = setTimeout(r3, 35);
  k2 && (t3 = requestAnimationFrame(r3));
}
function z2(n2) {
  var t3 = r2, u4 = n2.__c;
  "function" == typeof u4 && (n2.__c = void 0, u4()), r2 = t3;
}
function B2(n2) {
  var t3 = r2;
  n2.__c = n2.__(), r2 = t3;
}
function C2(n2, t3) {
  return !n2 || n2.length !== t3.length || t3.some(function(t4, r3) {
    return t4 !== n2[r3];
  });
}
function D2(n2, t3) {
  return "function" == typeof t3 ? t3(n2) : t3;
}

// frontend-src/utils.ts
var ACTIVE_STATUSES = /* @__PURE__ */ new Set(["running", "active", "starting"]);
var COMPLETED_STATUSES = /* @__PURE__ */ new Set(["done", "completed", "final"]);
var FAILED_STATUSES = /* @__PURE__ */ new Set(["failed", "error"]);
var CANCELLED_STATUSES = /* @__PURE__ */ new Set(["cancelled", "canceled", "stopped"]);
var HOST_LABEL = "[a-z0-9](?:[a-z0-9-]*[a-z0-9])?";
var HOST_PATTERN = new RegExp(`^(?:${HOST_LABEL})(?:\\.(?:${HOST_LABEL}))*$`, "i");
var WILDCARD_PATTERN = new RegExp(`^\\*\\.(?:${HOST_LABEL})(?:\\.(?:${HOST_LABEL}))+$`, "i");
var IPV4_SCOPE_PATTERN = /^(\d{1,3}(?:\.\d{1,3}){3})(?::(\d+))?$/;
var IPV6_SCOPE_PATTERN = /^\[([0-9a-f:.]+)](?::(\d+))?$/i;
var IPV4_OCTET_COUNT = 4;
var MIN_IPV4_OCTET = 0;
var MAX_IPV4_OCTET = 255;
var MIN_PORT = 1;
var MAX_PORT = 65535;
function collectionBucket(status) {
  const value = status.trim().toLowerCase();
  if (ACTIVE_STATUSES.has(value)) return "running";
  if (COMPLETED_STATUSES.has(value)) return "completed";
  if (FAILED_STATUSES.has(value)) return "failed";
  if (CANCELLED_STATUSES.has(value)) return "cancelled";
  return "other";
}
function providerLabel(provider) {
  if (provider === "hunter") return "\u9E70\u56FE Hunter";
  if (provider === "fofa") return "FOFA + \u5929\u773C\u67E5";
  return provider || "\u672A\u6807\u660E\u6570\u636E\u6E90";
}
function statusLabel(status) {
  const labels = {
    running: "\u8FDB\u884C\u4E2D",
    completed: "\u5DF2\u5B8C\u6210",
    failed: "\u5931\u8D25",
    cancelled: "\u5DF2\u505C\u6B62"
  };
  return labels[collectionBucket(status)] ?? (status || "\u672A\u77E5");
}
function approvalModeLabel(mode) {
  if (mode === "full") return "\u5B8C\u5168\u8BBF\u95EE";
  if (mode === "auto") return "LLM \u81EA\u52A8\u5BA1\u6279";
  return "\u672A\u8BB0\u5F55";
}
function formatTime(value) {
  if (!value || value <= 0) return "\u2014";
  return new Date(value).toLocaleString("zh-CN", { hour12: false });
}
function formatDuration(start, end) {
  const total = Math.max(0, Math.floor(((end ?? Date.now()) - start) / 1e3));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total % 3600 / 60);
  const seconds = total % 60;
  if (hours) return `${hours}h ${minutes}m`;
  if (minutes) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}
function runTitle(run) {
  return run.name.trim() || `\u6536\u96C6\u4EFB\u52A1 ${run.id.slice(0, 8)}`;
}
function runSubtitle(run) {
  const line = run.scope_prompt.split(/\r?\n/).map((item) => item.trim()).find(Boolean) ?? "\u672A\u586B\u5199\u8303\u56F4";
  return line.length > 96 ? `${line.slice(0, 96)}\u2026` : line;
}
function filterRuns(runs, filter, query) {
  const needle = query.trim().toLowerCase();
  return runs.filter((run) => {
    if (filter !== "all" && collectionBucket(run.status) !== filter) return false;
    if (!needle) return true;
    return [run.id, run.name, run.provider, run.scope_prompt, providerLabel(run.provider)].some((value) => value.toLowerCase().includes(needle));
  });
}
function collectionMetrics(runs) {
  return runs.reduce((metrics, run) => {
    metrics.assets += run.total || 0;
    metrics[collectionBucket(run.status)] = (metrics[collectionBucket(run.status)] ?? 0) + 1;
    return metrics;
  }, { assets: 0, running: 0, completed: 0, failed: 0, cancelled: 0, other: 0 });
}
var COLLECTION_FAILURE_COPY = {
  missing_configuration: "\u672A\u914D\u7F6E\u6570\u636E\u6E90\u51ED\u636E",
  provider_auth: "\u6570\u636E\u6E90\u8BA4\u8BC1\u5931\u8D25",
  skill_mismatch: "\u6536\u96C6\u8303\u56F4\u4E0E\u6240\u9009 Skill \u4E0D\u5339\u914D",
  provider_error: "\u6570\u636E\u6E90\u670D\u52A1\u5F02\u5E38",
  import_failed: "\u8D44\u4EA7\u5165\u5E93\u5931\u8D25",
  agent_error: "\u6536\u96C6 Agent \u5F02\u5E38\u7ED3\u675F",
  incomplete_finalization: "\u6536\u96C6\u672A\u63D0\u4EA4\u5B8C\u6210\u56DE\u6267",
  watchdog_timeout: "\u6536\u96C6\u6267\u884C\u8D85\u65F6",
  startup_timeout: "\u6536\u96C6\u4EFB\u52A1\u542F\u52A8\u8D85\u65F6",
  unexpected_exit: "\u6536\u96C6\u8FDB\u7A0B\u5F02\u5E38\u7ED3\u675F",
  interrupted: "\u6536\u96C6\u4EFB\u52A1\u88AB\u4E2D\u65AD"
};
function collectionResultDescription(run) {
  const bucket = collectionBucket(run.status);
  const reason = run.failure_message?.trim() || (run.failure_code ? COLLECTION_FAILURE_COPY[run.failure_code] : void 0);
  if (bucket === "failed") return run.total ? `\u5DF2\u5165\u5E93 ${run.total} \u6761\uFF0C\u4EFB\u52A1\u672A\u5B8C\u6574\u5B8C\u6210\uFF1A${reason ?? "\u6536\u96C6\u5931\u8D25"}` : reason ?? "\u6536\u96C6\u4EFB\u52A1\u672A\u80FD\u5B8C\u6574\u5B8C\u6210";
  if (bucket === "cancelled") return run.total ? `\u5DF2\u5165\u5E93 ${run.total} \u6761\uFF0C\u4EFB\u52A1\u5DF2\u4E2D\u65AD` : reason ?? "\u4EFB\u52A1\u88AB\u624B\u52A8\u505C\u6B62\u6216\u5E94\u7528\u9000\u51FA\u4E2D\u65AD";
  return void 0;
}
function isHackerOneUrl(value) {
  try {
    const url = new URL(value.startsWith("//") ? `https:${value}` : value);
    return /^https?:$/i.test(url.protocol) && /^(www\.)?hackerone\.com$/i.test(url.hostname) && url.pathname !== "/";
  } catch {
    return false;
  }
}
function hasValidPort(value) {
  if (value === void 0) return true;
  const port = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(port) && port >= MIN_PORT && port <= MAX_PORT;
}
function isIpv4Address(value) {
  const octets = value.split(".");
  return octets.length === IPV4_OCTET_COUNT && octets.every((octet) => {
    const number = Number(octet);
    return /^\d{1,3}$/.test(octet) && Number.isInteger(number) && number >= MIN_IPV4_OCTET && number <= MAX_IPV4_OCTET;
  });
}
function isIpv6Address(value) {
  try {
    new URL(`http://[${value}]/`);
    return true;
  } catch {
    return false;
  }
}
function resemblesIpScope(value) {
  return value.startsWith("[") || /^\d+(?:\.\d+)+(?:[:/].*)?$/.test(value) || value.includes(":") && /^[0-9a-f:./]+$/i.test(value);
}
function isIpScope(value) {
  const ipv4 = IPV4_SCOPE_PATTERN.exec(value);
  if (ipv4) return isIpv4Address(ipv4[1]) && hasValidPort(ipv4[2]);
  const ipv6 = IPV6_SCOPE_PATTERN.exec(value);
  return Boolean(ipv6 && isIpv6Address(ipv6[1]) && hasValidPort(ipv6[2]));
}
function networkScope(value) {
  if (value.startsWith("*.")) return WILDCARD_PATTERN.test(value);
  if (value.includes("*") || value.startsWith(".")) return false;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value) || value.startsWith("//")) return isHackerOneUrl(value);
  if (resemblesIpScope(value)) return isIpScope(value);
  return HOST_PATTERN.test(value);
}
function companyScope(value) {
  return !resemblesIpScope(value) && !value.includes("*") && !value.includes("://") && !value.startsWith("//") && /[\p{L}\p{N}]/u.test(value) && !/[\p{Cc}]/u.test(value);
}
function stripScopeComment(line) {
  const trimmed = line.trim();
  if (trimmed.startsWith("#")) return "";
  return line.split(/\s+#/, 1)[0].trim();
}
function scopeLines(prompt) {
  return prompt.split(/\r?\n/).map(stripScopeComment).filter(Boolean);
}
function normalizeCollectorScope(prompt) {
  return scopeLines(prompt).join("\n");
}
function fofaNetworkScope(value) {
  if (!networkScope(value)) return false;
  if (value.startsWith("*.") || resemblesIpScope(value)) return true;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value) || value.startsWith("//")) return false;
  return value.includes(".");
}
function fofaScopeRequiresTianyan(prompt) {
  return scopeLines(prompt).some((line) => companyScope(line) && !fofaNetworkScope(line));
}
function validateCollectorScope(provider, prompt) {
  const lines = scopeLines(prompt);
  const error = provider === "fofa" ? "FOFA \u7684\u6536\u96C6\u8303\u56F4\u5FC5\u987B\u662F\u4F01\u4E1A\u540D\u79F0\u3001\u901A\u914D\u7B26\u57DF\u540D\u6216\u56FA\u5B9A\u4E3B\u673A\uFF08\u8BF7\u6309\u884C\u8F93\u5165\uFF09" : "\u9E70\u56FE Hunter \u7684\u6536\u96C6\u8303\u56F4\u5FC5\u987B\u662F HackerOne \u94FE\u63A5\u3001handle\u3001\u901A\u914D\u7B26\u57DF\u540D\u6216\u56FA\u5B9A\u4E3B\u673A\uFF08\u8BF7\u6309\u884C\u8F93\u5165\uFF09";
  if (!lines.length) return error;
  const valid = provider === "hunter" ? lines.every(networkScope) : lines.every((line) => fofaNetworkScope(line) || companyScope(line));
  return valid ? void 0 : error;
}
function printableToolValue(value) {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}
function toolLabel(tool) {
  return tool.name?.trim() || "\u5DE5\u5177\u8C03\u7528";
}

// frontend-src/recycle-state.ts
var RECYCLE_STATE_VERSION = 1;
var MAX_RECYCLE_STATE_BYTES = 16 * 1024;
var DEFAULT_ASSET_PAGE = 1;
var DEFAULT_ASSET_PAGE_SIZE = 50;
var INITIAL_ASSET_FILTERS = {
  importedOnly: false,
  page: DEFAULT_ASSET_PAGE,
  pageSize: DEFAULT_ASSET_PAGE_SIZE
};
var EMPTY_COLLECT_DRAFT = {
  open: false,
  prompt: "",
  name: "",
  workdir: "",
  providerTouched: false
};
var SETTINGS_STRING_KEYS = [
  "hunterApiBaseUrl",
  "fofaApiBaseUrl",
  "hunterSkillPath",
  "fofaSkillPath"
];
var SETTINGS_DRAFT_KEYS = ["provider", ...SETTINGS_STRING_KEYS];
var VALID_TABS = /* @__PURE__ */ new Set(["runs", "assets"]);
var VALID_RUN_FILTERS = /* @__PURE__ */ new Set(["all", "running", "completed", "failed", "cancelled"]);
var VALID_PROVIDERS = /* @__PURE__ */ new Set(["hunter", "fofa"]);
var VALID_ASSET_PAGE_SIZES = /* @__PURE__ */ new Set([25, 50, 100]);
var MAX_ID_BYTES = 256;
var MAX_QUERY_BYTES = 512;
var MAX_SHORT_TEXT_BYTES = 1024;
var MAX_PROMPT_BYTES = 12 * 1024;
var BUDGET_MIN_SHRINK_BYTES = 64;
var BUDGET_SHRINK_DIVISOR = 4;
var UTF8_ENCODER = new TextEncoder();
function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function utf8ByteLength(text) {
  return UTF8_ENCODER.encode(text).length;
}
function truncateUtf8(text, maxBytes) {
  if (maxBytes <= 0 || !text) return "";
  if (utf8ByteLength(text) <= maxBytes) return text;
  let result = "";
  let bytes = 0;
  for (const char of text) {
    const charBytes = utf8ByteLength(char);
    if (bytes + charBytes > maxBytes) break;
    result += char;
    bytes += charBytes;
  }
  return result;
}
function sanitizeOptionalId(value) {
  if (typeof value !== "string") return void 0;
  const trimmed = value.trim();
  return trimmed ? truncateUtf8(trimmed, MAX_ID_BYTES) : void 0;
}
function sanitizeBoundedString(value, maxBytes) {
  return typeof value === "string" ? truncateUtf8(value, maxBytes) : "";
}
function sanitizeProvider(value) {
  return typeof value === "string" && VALID_PROVIDERS.has(value) ? value : void 0;
}
function extractContextProjectId(context) {
  if (!isRecord(context)) return void 0;
  const direct = sanitizeOptionalId(context.projectId);
  if (direct) return direct;
  if (isRecord(context.project)) {
    const nested = sanitizeOptionalId(context.project.projectId) ?? sanitizeOptionalId(context.project.id);
    if (nested) return nested;
  }
  if (isRecord(context.workspace) && isRecord(context.workspace.binding)) {
    return sanitizeOptionalId(context.workspace.binding.projectId);
  }
  return void 0;
}
function readHostState(host) {
  return typeof host.getState === "function" ? host.getState() : void 0;
}
function writeHostState(host, value, options) {
  if (typeof host.setState === "function") host.setState(value, options);
}
function isCollectDraftDirty(draft) {
  if (!draft?.open) return false;
  return Boolean(draft.prompt.trim() || draft.name.trim() || draft.workdir.trim());
}
function sanitizeAssetFilters(raw, fallbackRunId) {
  if (!isRecord(raw)) return { ...INITIAL_ASSET_FILTERS, runId: fallbackRunId };
  const runId = fallbackRunId ?? sanitizeOptionalId(raw.runId);
  const provider = sanitizeProvider(raw.provider);
  const query = sanitizeBoundedString(raw.query, MAX_QUERY_BYTES).trim() || void 0;
  const importedOnly = typeof raw.importedOnly === "boolean" ? raw.importedOnly : false;
  const page2 = typeof raw.page === "number" && Number.isSafeInteger(raw.page) && raw.page >= DEFAULT_ASSET_PAGE ? raw.page : DEFAULT_ASSET_PAGE;
  const pageSize = typeof raw.pageSize === "number" && VALID_ASSET_PAGE_SIZES.has(raw.pageSize) ? raw.pageSize : DEFAULT_ASSET_PAGE_SIZE;
  return { ...runId ? { runId } : {}, ...provider ? { provider } : {}, ...query ? { query } : {}, importedOnly, page: page2, pageSize };
}
function sanitizeCollectDraft(raw) {
  if (!isRecord(raw) || raw.open !== true) return void 0;
  const provider = sanitizeProvider(raw.provider);
  const providerTouched = typeof raw.providerTouched === "boolean" ? raw.providerTouched : Boolean(provider);
  return {
    open: true,
    ...provider ? { provider } : {},
    providerTouched,
    prompt: sanitizeBoundedString(raw.prompt, MAX_PROMPT_BYTES),
    name: sanitizeBoundedString(raw.name, MAX_SHORT_TEXT_BYTES),
    workdir: sanitizeBoundedString(raw.workdir, MAX_SHORT_TEXT_BYTES)
  };
}
function fitRouteSnapshotBudget(snapshot) {
  if (utf8ByteLength(JSON.stringify(snapshot)) < MAX_RECYCLE_STATE_BYTES) return snapshot;
  if (!snapshot.collectDraft) return { ...snapshot, query: "" };
  const withoutPrompt = { ...snapshot, collectDraft: { ...snapshot.collectDraft, prompt: "" } };
  const remaining = MAX_RECYCLE_STATE_BYTES - 1 - utf8ByteLength(JSON.stringify(withoutPrompt));
  if (remaining <= 0) return { ...snapshot, collectDraft: void 0 };
  let budget = remaining;
  while (budget >= 0) {
    const candidate = {
      ...snapshot,
      collectDraft: { ...snapshot.collectDraft, prompt: truncateUtf8(snapshot.collectDraft.prompt, budget) }
    };
    if (utf8ByteLength(JSON.stringify(candidate)) < MAX_RECYCLE_STATE_BYTES) return candidate;
    budget -= Math.max(BUDGET_MIN_SHRINK_BYTES, Math.ceil(budget / BUDGET_SHRINK_DIVISOR));
  }
  return withoutPrompt;
}
function createRouteStateSnapshot(input) {
  const projectId = sanitizeOptionalId(input.projectId);
  const tab = VALID_TABS.has(input.tab) ? input.tab : "runs";
  const runFilter = VALID_RUN_FILTERS.has(input.runFilter) ? input.runFilter : "all";
  const query = sanitizeBoundedString(input.query, MAX_QUERY_BYTES);
  const selectedRunId = sanitizeOptionalId(input.selectedRunId);
  const assetRunId = sanitizeOptionalId(input.assetRunId ?? input.assetFilters.runId);
  const assetFilters = sanitizeAssetFilters(input.assetFilters, assetRunId);
  const collectDraft = sanitizeCollectDraft(input.collectDraft);
  return fitRouteSnapshotBudget({
    version: RECYCLE_STATE_VERSION,
    kind: "route",
    ...projectId ? { projectId } : {},
    tab,
    runFilter,
    query,
    ...selectedRunId ? { selectedRunId } : {},
    ...assetRunId ? { assetRunId } : {},
    assetFilters,
    ...collectDraft ? { collectDraft } : {}
  });
}
function restoreRouteState(raw, expectedProjectId) {
  if (!isRecord(raw) || raw.version !== RECYCLE_STATE_VERSION || raw.kind !== "route") return void 0;
  if (raw.projectId !== void 0 && raw.projectId !== null && typeof raw.projectId !== "string") return void 0;
  const restoredProjectId = sanitizeOptionalId(raw.projectId);
  if ((restoredProjectId ?? null) !== (sanitizeOptionalId(expectedProjectId) ?? null)) return void 0;
  const tab = typeof raw.tab === "string" && VALID_TABS.has(raw.tab) ? raw.tab : "runs";
  const runFilter = typeof raw.runFilter === "string" && VALID_RUN_FILTERS.has(raw.runFilter) ? raw.runFilter : "all";
  const assetRunId = sanitizeOptionalId(raw.assetRunId) ?? (isRecord(raw.assetFilters) ? sanitizeOptionalId(raw.assetFilters.runId) : void 0);
  return createRouteStateSnapshot({
    projectId: restoredProjectId,
    tab,
    runFilter,
    query: sanitizeBoundedString(raw.query, MAX_QUERY_BYTES),
    selectedRunId: sanitizeOptionalId(raw.selectedRunId),
    assetRunId,
    assetFilters: sanitizeAssetFilters(raw.assetFilters, assetRunId),
    collectDraft: sanitizeCollectDraft(raw.collectDraft)
  });
}
function settingsDraftFrom(settings) {
  return {
    provider: settings.provider === "fofa" ? "fofa" : "hunter",
    hunterApiBaseUrl: settings.hunterApiBaseUrl ?? "",
    fofaApiBaseUrl: settings.fofaApiBaseUrl ?? "",
    hunterSkillPath: settings.hunterSkillPath ?? "",
    fofaSkillPath: settings.fofaSkillPath ?? ""
  };
}
function pickSettingsDraftFields(draft) {
  return {
    provider: draft.provider === "fofa" ? "fofa" : "hunter",
    hunterApiBaseUrl: sanitizeBoundedString(draft.hunterApiBaseUrl, MAX_SHORT_TEXT_BYTES),
    fofaApiBaseUrl: sanitizeBoundedString(draft.fofaApiBaseUrl, MAX_SHORT_TEXT_BYTES),
    hunterSkillPath: sanitizeBoundedString(draft.hunterSkillPath, MAX_SHORT_TEXT_BYTES),
    fofaSkillPath: sanitizeBoundedString(draft.fofaSkillPath, MAX_SHORT_TEXT_BYTES)
  };
}
function isSettingsDraftDirty(settings, draft) {
  const baseline = settingsDraftFrom(settings);
  return SETTINGS_DRAFT_KEYS.some((key) => draft[key] !== baseline[key]);
}
function mergeRestoredSettingsDraft(settings, restored) {
  const baseline = settingsDraftFrom(settings);
  return restored ? { ...baseline, ...restored } : baseline;
}
function sanitizePartialSettingsDraft(raw) {
  if (!isRecord(raw)) return void 0;
  const draftFields = {};
  const provider = sanitizeProvider(raw.provider);
  if (provider) draftFields.provider = provider;
  for (const key of SETTINGS_STRING_KEYS) {
    if (typeof raw[key] === "string") draftFields[key] = truncateUtf8(raw[key], MAX_SHORT_TEXT_BYTES);
  }
  return Object.keys(draftFields).length > 0 ? draftFields : void 0;
}
function createSettingsStateSnapshot(draft) {
  return {
    version: RECYCLE_STATE_VERSION,
    kind: "settings",
    draftFields: pickSettingsDraftFields(draft)
  };
}
function restoreSettingsState(raw) {
  if (!isRecord(raw) || raw.version !== RECYCLE_STATE_VERSION || raw.kind !== "settings") return void 0;
  const draftFields = sanitizePartialSettingsDraft(raw.draftFields);
  if (!draftFields) return void 0;
  const snapshot = { version: RECYCLE_STATE_VERSION, kind: "settings", draftFields };
  return utf8ByteLength(JSON.stringify(snapshot)) < MAX_RECYCLE_STATE_BYTES ? snapshot : void 0;
}

// node_modules/.pnpm/preact@10.27.2/node_modules/preact/jsx-runtime/dist/jsxRuntime.module.js
var f3 = 0;
var i3 = Array.isArray;
function u3(e3, t3, n2, o3, i4, u4) {
  t3 || (t3 = {});
  var a3, c3, p3 = t3;
  if ("ref" in p3) for (c3 in p3 = {}, t3) "ref" == c3 ? a3 = t3[c3] : p3[c3] = t3[c3];
  var l3 = { type: e3, props: p3, key: n2, ref: a3, __k: null, __: null, __b: 0, __e: null, __c: null, constructor: void 0, __v: --f3, __i: -1, __u: 0, __source: i4, __self: u4 };
  if ("function" == typeof e3 && (a3 = e3.defaultProps)) for (c3 in a3) void 0 === p3[c3] && (p3[c3] = a3[c3]);
  return l.vnode && l.vnode(l3), l3;
}

// frontend-src/ui.tsx
var TOKEN_CLASSES = /* @__PURE__ */ new Set(["danger", "primary", "text", "compact"]);
var idSequence = 0;
function nextId(prefix) {
  idSequence += 1;
  return `${prefix}-${idSequence}`;
}
function joinClasses(...names) {
  return names.filter(Boolean).join(" ");
}
function Button({ className = "", children, variant, size, loading = false, buttonRef, disabled, type = "button", ...props }) {
  const tokens = className.split(/\s+/).filter(Boolean);
  const tokenSet = new Set(tokens);
  const resolvedVariant = variant ?? (tokenSet.has("danger") ? "danger" : tokenSet.has("primary") ? "primary" : tokenSet.has("text") ? "ghost" : "outline");
  const resolvedSize = size ?? (tokenSet.has("compact") ? "sm" : "md");
  return /* @__PURE__ */ u3(
    "button",
    {
      ...props,
      ref: buttonRef,
      type,
      className: joinClasses("xui-button", ...tokens.filter((name) => !TOKEN_CLASSES.has(name))),
      "data-variant": resolvedVariant,
      "data-size": resolvedSize,
      disabled: disabled || loading,
      "aria-busy": loading || void 0,
      children: [
        loading ? /* @__PURE__ */ u3("span", { className: "xui-spinner", "aria-hidden": "true" }) : null,
        children
      ]
    }
  );
}
function Select({ options, value, onChange, className = "", ...props }) {
  return /* @__PURE__ */ u3(
    "select",
    {
      ...props,
      className: joinClasses("xui-select-trigger", className),
      value,
      onChange: (event) => {
        const selected = options.find((option) => option.value === event.currentTarget.value);
        if (!selected) throw new Error("Invalid plugin selection");
        onChange(selected.value);
      },
      children: options.map((option) => /* @__PURE__ */ u3("option", { value: option.value, children: option.label }, option.value))
    }
  );
}
function Input({ className = "", onChange, ...props }) {
  return /* @__PURE__ */ u3("input", { ...props, className: joinClasses("xui-input", className), onInput: onChange });
}
function Textarea({ className = "", onChange, ...props }) {
  return /* @__PURE__ */ u3("textarea", { ...props, className: joinClasses("xui-textarea", className), onInput: onChange });
}
function Field({ label, hint, error, children }) {
  const [id] = d2(() => nextId("xui-field"));
  const describedBy = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || void 0;
  return /* @__PURE__ */ u3("div", { className: "xui-field", children: [
    /* @__PURE__ */ u3("label", { className: "xui-label", htmlFor: id, children: label }),
    children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : void 0 }),
    hint ? /* @__PURE__ */ u3("span", { className: "xui-field-hint", id: `${id}-hint`, children: hint }) : null,
    error ? /* @__PURE__ */ u3("span", { className: "xui-field-error", id: `${id}-error`, children: error }) : null
  ] });
}
function Checkbox({ label, checked, disabled = false, onCheckedChange, className = "" }) {
  return /* @__PURE__ */ u3("label", { className: joinClasses("xui-choice", className), children: [
    /* @__PURE__ */ u3("input", { type: "checkbox", className: "xui-checkbox", checked, disabled, onChange: (event) => onCheckedChange(event.currentTarget.checked) }),
    /* @__PURE__ */ u3("span", { children: label })
  ] });
}
function Badge({ tone = "neutral", children }) {
  return /* @__PURE__ */ u3("span", { className: "xui-badge", "data-tone": tone, children });
}
function Tabs({ label, value, onValueChange, items }) {
  const selected = items.find((item) => item.value === value) ?? items[0];
  return /* @__PURE__ */ u3("div", { className: "xui-tabs", children: [
    /* @__PURE__ */ u3("div", { className: "xui-tabs-list", role: "tablist", "aria-label": label, children: items.map((item) => {
      const active = item.value === value;
      return /* @__PURE__ */ u3(
        "button",
        {
          type: "button",
          role: "tab",
          className: "xui-tab",
          "aria-selected": active,
          "data-active": active ? "true" : void 0,
          onClick: () => onValueChange(item.value),
          children: [
            item.label,
            active ? /* @__PURE__ */ u3("span", { className: "xui-tab-indicator", "aria-hidden": "true" }) : null
          ]
        },
        item.value
      );
    }) }),
    /* @__PURE__ */ u3("div", { className: "xui-tab-panel", role: "tabpanel", children: selected?.content })
  ] });
}
function Table({ "aria-label": label, className = "", children }) {
  return /* @__PURE__ */ u3("div", { className: "xui-table-scroll", children: /* @__PURE__ */ u3("table", { className: joinClasses("xui-table", className), "aria-label": label, children }) });
}
function TableHead({ children }) {
  return /* @__PURE__ */ u3("thead", { className: "xui-table-head", children });
}
function TableBody({ children }) {
  return /* @__PURE__ */ u3("tbody", { children });
}
function TableRow({ children, selected = false }) {
  return /* @__PURE__ */ u3("tr", { className: "xui-table-row", "data-selected": selected ? "true" : void 0, children });
}
function TableHeader({ className = "", children }) {
  return /* @__PURE__ */ u3("th", { scope: "col", className: joinClasses("xui-table-cell", className), children });
}
function TableCell({ className = "", title, children }) {
  const ellipsis = className.split(" ").includes("ellipsis");
  return /* @__PURE__ */ u3("td", { className: joinClasses("xui-table-cell", className), title, children: ellipsis ? /* @__PURE__ */ u3("span", { className: "xui-ellipsis", children }) : children });
}
function Modal({ title, children, onClose, footer, busy = false }) {
  const [titleId] = d2(() => nextId("xui-dialog-title"));
  const dialog = A2(null);
  const latest = A2({ busy, onClose });
  latest.current = { busy, onClose };
  y2(() => {
    const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const finePointer = window.matchMedia?.("(pointer: fine)").matches ?? true;
    const first = finePointer ? dialog.current?.querySelector("input:not([disabled]),textarea:not([disabled]),select:not([disabled])") : null;
    (first ?? dialog.current)?.focus();
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !latest.current.busy) latest.current.onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      returnFocus?.focus();
    };
  }, []);
  const close = () => {
    if (!busy) onClose();
  };
  return /* @__PURE__ */ u3("div", { className: "xui-dialog-backdrop", onMouseDown: (event) => {
    if (event.target === event.currentTarget) close();
  }, children: /* @__PURE__ */ u3("div", { ref: dialog, className: "xui-dialog ad-shared-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": titleId, tabIndex: -1, children: [
    /* @__PURE__ */ u3("div", { className: "xui-dialog-header", children: [
      /* @__PURE__ */ u3("h2", { className: "xui-dialog-title", id: titleId, children: title }),
      /* @__PURE__ */ u3("button", { type: "button", className: "xui-button", "data-variant": "ghost", "data-size": "icon", "aria-label": "\u5173\u95ED", disabled: busy, onClick: close, children: /* @__PURE__ */ u3(Icon, { children: [
        /* @__PURE__ */ u3("path", { d: "M18 6 6 18" }),
        /* @__PURE__ */ u3("path", { d: "m6 6 12 12" })
      ] }) })
    ] }),
    /* @__PURE__ */ u3("div", { className: "xui-dialog-content", children }),
    /* @__PURE__ */ u3("div", { className: "xui-dialog-footer", children: footer })
  ] }) });
}
function ConfirmModal({
  title,
  detail,
  confirmLabel,
  danger = false,
  busy = false,
  onClose,
  onConfirm
}) {
  const close = () => {
    if (!busy) onClose();
  };
  return /* @__PURE__ */ u3(
    Modal,
    {
      title,
      busy,
      onClose: close,
      footer: /* @__PURE__ */ u3(k, { children: [
        /* @__PURE__ */ u3(Button, { disabled: busy, onClick: close, children: "\u53D6\u6D88" }),
        /* @__PURE__ */ u3(Button, { variant: danger ? "danger" : "primary", loading: busy, onClick: onConfirm, children: confirmLabel })
      ] }),
      children: /* @__PURE__ */ u3("p", { className: "ad-confirm-detail", children: detail })
    }
  );
}
function StatusBadge({ status }) {
  const bucket = collectionBucket(status);
  return /* @__PURE__ */ u3(Badge, { tone: bucket === "completed" ? "success" : bucket === "failed" ? "danger" : bucket === "running" ? "warning" : "neutral", children: statusLabel(status) });
}
function EmptyState({ children }) {
  return typeof children === "string" ? /* @__PURE__ */ u3("div", { className: "xui-empty", children: /* @__PURE__ */ u3("strong", { children }) }) : /* @__PURE__ */ u3("div", { className: "xui-empty", children: [
    /* @__PURE__ */ u3("strong", { children: "\u6536\u96C6\u4EFB\u52A1" }),
    /* @__PURE__ */ u3("div", { children })
  ] });
}
function ErrorState({ error, onRetry }) {
  return /* @__PURE__ */ u3("div", { className: "xui-error", role: "alert", children: [
    /* @__PURE__ */ u3("div", { children: [
      /* @__PURE__ */ u3("strong", { children: "\u8BFB\u53D6\u5931\u8D25" }),
      /* @__PURE__ */ u3("p", { children: error })
    ] }),
    /* @__PURE__ */ u3(Button, { size: "sm", onClick: onRetry, children: "\u91CD\u65B0\u8BFB\u53D6" })
  ] });
}
function Notice({ children, action }) {
  return /* @__PURE__ */ u3("div", { className: "ad-notice", children: [
    /* @__PURE__ */ u3("span", { children }),
    action
  ] });
}
function Section({ title, actions, children }) {
  return /* @__PURE__ */ u3("section", { className: "ad-section", children: [
    /* @__PURE__ */ u3("div", { className: "ad-section-title", children: [
      /* @__PURE__ */ u3("strong", { children: title }),
      /* @__PURE__ */ u3("span", { children: actions })
    ] }),
    /* @__PURE__ */ u3("div", { className: "ad-section-body", children })
  ] });
}
function Icon({ children }) {
  return /* @__PURE__ */ u3("svg", { className: "ad-icon", viewBox: "0 0 24 24", width: "16", height: "16", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children });
}
function RefreshIcon() {
  return /* @__PURE__ */ u3(Icon, { children: [
    /* @__PURE__ */ u3("path", { d: "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" }),
    /* @__PURE__ */ u3("path", { d: "M21 3v5h-5" })
  ] });
}
function PlusIcon() {
  return /* @__PURE__ */ u3(Icon, { children: [
    /* @__PURE__ */ u3("path", { d: "M5 12h14" }),
    /* @__PURE__ */ u3("path", { d: "M12 5v14" })
  ] });
}
function StageMark({ state }) {
  return /* @__PURE__ */ u3("span", { className: "ad-stage-mark", "aria-hidden": "true", children: /* @__PURE__ */ u3("svg", { viewBox: "0 0 24 24", width: "12", height: "12", fill: "none", stroke: "currentColor", strokeWidth: "3", strokeLinecap: "round", strokeLinejoin: "round", children: [
    state === "done" ? /* @__PURE__ */ u3("path", { d: "M20 6 9 17l-5-5" }) : null,
    state === "failed" ? /* @__PURE__ */ u3(k, { children: [
      /* @__PURE__ */ u3("path", { d: "M18 6 6 18" }),
      /* @__PURE__ */ u3("path", { d: "m6 6 12 12" })
    ] }) : null,
    state === "skipped" ? /* @__PURE__ */ u3("path", { d: "M6 12h12" }) : null
  ] }) });
}

// frontend-src/asset-pool.tsx
function AssetPool({ api, runs, selectedRunId, filters, onFilters, onSelectedRunId }) {
  const [queryDraft, setQueryDraft] = d2(() => filters.query ?? "");
  const [page2, setPage] = d2();
  const [selected, setSelected] = d2([]);
  const [loading, setLoading] = d2(false);
  const [error, setError] = d2();
  const [notice, setNotice] = d2();
  const [importOpen, setImportOpen] = d2(false);
  const [projects, setProjects] = d2();
  const [projectsError, setProjectsError] = d2();
  const [projectId, setProjectId] = d2("");
  const [mutating, setMutating] = d2(false);
  const [deleteOpen, setDeleteOpen] = d2(false);
  const latestFilters = A2(filters);
  const projectRequestGeneration = A2(0);
  latestFilters.current = filters;
  const load = q2(async (requestedFilters = filters) => {
    setLoading(true);
    setError(void 0);
    setPage(void 0);
    setSelected([]);
    try {
      const next = await api.assets(requestedFilters);
      if (latestFilters.current !== requestedFilters) return;
      const lastPage = Math.max(1, Math.ceil(next.total / requestedFilters.pageSize));
      if (!next.items.length && requestedFilters.page > lastPage) {
        onFilters((current) => ({ ...current, page: lastPage }));
        return;
      }
      setPage(next);
      setSelected([]);
    } catch (reason) {
      if (latestFilters.current === requestedFilters) setError(`\u8BFB\u53D6\u8D44\u4EA7\u6C60\u5931\u8D25\uFF1A${String(reason)}`);
    } finally {
      if (latestFilters.current === requestedFilters) setLoading(false);
    }
  }, [api, filters, onFilters]);
  y2(() => {
    void load();
  }, [load]);
  y2(() => {
    if (selectedRunId !== filters.runId) onFilters((current) => ({ ...current, runId: selectedRunId, page: 1 }));
  }, [filters.runId, onFilters, selectedRunId]);
  const update = (next) => onFilters((current) => ({ ...current, ...next, page: next.page ?? 1 }));
  const openImport = async () => {
    const generation = ++projectRequestGeneration.current;
    setImportOpen(true);
    setProjectId("");
    setProjects(void 0);
    setProjectsError(void 0);
    try {
      const next = await api.projects();
      if (generation === projectRequestGeneration.current) setProjects(next);
    } catch (reason) {
      if (generation === projectRequestGeneration.current) setProjectsError(`\u8BFB\u53D6\u9879\u76EE\u5217\u8868\u5931\u8D25\uFF1A${String(reason)}`);
    }
  };
  const confirmImport = async () => {
    if (!projectId) {
      setProjectsError("\u8BF7\u9009\u62E9\u76EE\u6807\u9879\u76EE\u3002");
      return;
    }
    setMutating(true);
    try {
      const result = await api.importAssets(selected, projectId);
      setImportOpen(false);
      setProjectId("");
      await load(latestFilters.current);
      setNotice(`\u5BFC\u5165\u5B8C\u6210\uFF1A\u65B0\u589E ${result.created}\uFF0C\u8DF3\u8FC7 ${result.skipped}\uFF0C\u5931\u8D25 ${result.failed}`);
    } catch (reason) {
      setProjectsError(`\u5BFC\u5165\u5931\u8D25\uFF1A${String(reason)}`);
    } finally {
      setMutating(false);
    }
  };
  const remove = async () => {
    const selectedCount = selected.length;
    setMutating(true);
    console.info("asset-discovery.assets.delete.started", { selectedCount });
    try {
      const result = await api.deleteAssets(selected);
      setDeleteOpen(false);
      await load(latestFilters.current);
      console.info("asset-discovery.assets.delete.completed", { selectedCount, deleted: result.deleted });
      setNotice(`\u5DF2\u5220\u9664 ${result.deleted} \u6761\u8D44\u4EA7\u3002`);
    } catch (reason) {
      console.error("asset-discovery.assets.delete.failed", { selectedCount, message: String(reason) });
      setError(`\u5220\u9664\u8D44\u4EA7\u5931\u8D25\uFF1A${String(reason)}`);
    } finally {
      setMutating(false);
    }
  };
  return /* @__PURE__ */ u3("section", { className: "ad-assets", "aria-busy": loading, children: [
    /* @__PURE__ */ u3(AssetFilterToolbar, { filters, queryDraft, runs, selectedCount: selected.length, mutating, onSubmit: () => update({ query: queryDraft.trim() || void 0 }), onQuery: (value) => {
      setQueryDraft(value);
      if (!value) update({ query: void 0 });
    }, onUpdate: update, onRun: onSelectedRunId, onImport: () => void openImport(), onDelete: () => setDeleteOpen(true) }),
    notice ? /* @__PURE__ */ u3(Notice, { children: notice }) : null,
    loading ? /* @__PURE__ */ u3("p", { className: "ad-muted", role: "status", children: "\u6B63\u5728\u8BFB\u53D6\u8D44\u4EA7\u6C60\u2026" }) : null,
    error ? /* @__PURE__ */ u3(ErrorState, { error, onRetry: () => void load() }) : null,
    !error && !loading && !page2?.items.length ? /* @__PURE__ */ u3(EmptyState, { children: "\u8D44\u4EA7\u6C60\u4E3A\u7A7A" }) : null,
    page2?.items.length ? /* @__PURE__ */ u3(AssetTable, { page: page2, filters, selected, mutating, onSelected: setSelected, onUpdate: update }) : null,
    importOpen ? /* @__PURE__ */ u3(ImportModal, { projects, error: projectsError, projectId, count: selected.length, saving: mutating, onProject: setProjectId, onClose: () => setImportOpen(false), onConfirm: () => void confirmImport() }) : null,
    deleteOpen ? /* @__PURE__ */ u3(ConfirmModal, { title: "\u5220\u9664\u53D1\u73B0\u8D44\u4EA7", detail: `\u786E\u8BA4\u5220\u9664\u9009\u4E2D\u7684 ${selected.length} \u6761\u8D44\u4EA7\uFF1F\u6B64\u64CD\u4F5C\u4E0D\u53EF\u6062\u590D\u3002`, confirmLabel: "\u5220\u9664", danger: true, busy: mutating, onClose: () => setDeleteOpen(false), onConfirm: () => void remove() }) : null
  ] });
}
function AssetFilterToolbar({ filters, queryDraft, runs, selectedCount, mutating, onSubmit, onQuery, onUpdate, onRun, onImport, onDelete }) {
  const selectRun = (value) => {
    const runId = value || void 0;
    onRun(runId);
    onUpdate({ runId });
  };
  return /* @__PURE__ */ u3("div", { className: "ad-filter-row", role: "search", "aria-label": "\u8D44\u4EA7\u6C60\u7B5B\u9009", children: [
    /* @__PURE__ */ u3(Select, { "aria-label": "\u6536\u96C6\u4EFB\u52A1\u7B5B\u9009", value: filters.runId ?? "", options: [{ value: "", label: "\u5168\u90E8\u6536\u96C6\u4EFB\u52A1" }, ...runs.map((run) => ({ value: run.id, label: runTitle(run) }))], onChange: selectRun }),
    /* @__PURE__ */ u3(Select, { "aria-label": "\u6570\u636E\u6E90\u7B5B\u9009", value: filters.provider ?? "", options: [{ value: "", label: "\u5168\u90E8\u6570\u636E\u6E90" }, { value: "hunter", label: "\u9E70\u56FE Hunter" }, { value: "fofa", label: "FOFA + \u5929\u773C\u67E5" }], onChange: (value) => onUpdate({ provider: value || void 0 }) }),
    /* @__PURE__ */ u3(Input, { "aria-label": "\u8D44\u4EA7 Host \u641C\u7D22", value: queryDraft, placeholder: "\u6309 Host \u6A21\u7CCA\u641C\u7D22", onChange: (event) => onQuery(event.currentTarget.value), onKeyDown: (event) => {
      if (event.key === "Enter" && !event.isComposing) {
        event.preventDefault();
        onSubmit();
      }
    } }),
    /* @__PURE__ */ u3(Button, { onClick: onSubmit, children: "\u641C\u7D22" }),
    /* @__PURE__ */ u3(Select, { "aria-label": "\u5BFC\u5165\u72B6\u6001\u7B5B\u9009", value: filters.importedOnly ? "imported" : "all", options: [{ value: "all", label: "\u5168\u90E8\u8D44\u4EA7" }, { value: "imported", label: "\u4EC5\u5DF2\u5BFC\u5165" }], onChange: (value) => onUpdate({ importedOnly: value === "imported" }) }),
    /* @__PURE__ */ u3(Button, { disabled: !selectedCount || mutating, onClick: onImport, children: [
      "\u5BFC\u5165\u5230\u9879\u76EE",
      selectedCount ? `\uFF08${selectedCount}\uFF09` : ""
    ] }),
    /* @__PURE__ */ u3(Button, { className: "danger", disabled: !selectedCount || mutating, onClick: onDelete, children: "\u5220\u9664\u9009\u4E2D" })
  ] });
}
function AssetTable({ page: page2, filters, selected, mutating, onSelected, onUpdate }) {
  const allSelected = Boolean(page2.items.length) && page2.items.every((asset) => selected.includes(asset.id));
  const lastPage = Math.max(1, Math.ceil(page2.total / filters.pageSize));
  const toggleAsset = (id, checked) => onSelected(checked ? [...selected, id] : selected.filter((item) => item !== id));
  return /* @__PURE__ */ u3(k, { children: [
    /* @__PURE__ */ u3(Table, { "aria-label": "\u53D1\u73B0\u8D44\u4EA7", children: [
      /* @__PURE__ */ u3(TableHead, { children: /* @__PURE__ */ u3(TableRow, { children: [
        /* @__PURE__ */ u3(TableHeader, { children: /* @__PURE__ */ u3(Checkbox, { label: /* @__PURE__ */ u3("span", { className: "ad-sr-only", children: "\u9009\u62E9\u5F53\u524D\u9875\u8D44\u4EA7" }), disabled: mutating, checked: allSelected, onCheckedChange: (checked) => onSelected(checked ? page2.items.map((asset) => asset.id) : []) }) }),
        /* @__PURE__ */ u3(TableHeader, { children: "\u7C7B\u578B" }),
        /* @__PURE__ */ u3(TableHeader, { children: "\u8D44\u4EA7" }),
        /* @__PURE__ */ u3(TableHeader, { children: "Host" }),
        /* @__PURE__ */ u3(TableHeader, { children: "\u6765\u6E90" }),
        /* @__PURE__ */ u3(TableHeader, { children: "\u5BFC\u5165\u72B6\u6001" }),
        /* @__PURE__ */ u3(TableHeader, { children: "\u53D1\u73B0\u65F6\u95F4" })
      ] }) }),
      /* @__PURE__ */ u3(TableBody, { children: page2.items.map((asset) => /* @__PURE__ */ u3(TableRow, { selected: selected.includes(asset.id), children: [
        /* @__PURE__ */ u3(TableCell, { children: /* @__PURE__ */ u3(Checkbox, { label: /* @__PURE__ */ u3("span", { className: "ad-sr-only", children: [
          "\u9009\u62E9 ",
          asset.raw_value
        ] }), disabled: mutating, checked: selected.includes(asset.id), onCheckedChange: (checked) => toggleAsset(asset.id, checked) }) }),
        /* @__PURE__ */ u3(TableCell, { children: asset.type }),
        /* @__PURE__ */ u3(TableCell, { className: "ellipsis", title: asset.raw_value, children: /* @__PURE__ */ u3("strong", { children: asset.raw_value }) }),
        /* @__PURE__ */ u3(TableCell, { className: "ellipsis", title: asset.host ?? "", children: asset.host || "\u2014" }),
        /* @__PURE__ */ u3(TableCell, { children: asset.source_provider ? providerLabel(asset.source_provider) : "\u2014" }),
        /* @__PURE__ */ u3(TableCell, { children: /* @__PURE__ */ u3(Badge, { tone: asset.imported ? "success" : "neutral", children: asset.imported ? "\u5DF2\u5BFC\u5165" : "\u672A\u5BFC\u5165" }) }),
        /* @__PURE__ */ u3(TableCell, { children: formatTime(asset.created_at) })
      ] }, asset.id)) })
    ] }),
    /* @__PURE__ */ u3("div", { className: "ad-pagination", children: [
      /* @__PURE__ */ u3("span", { children: [
        "\u5171 ",
        page2.total,
        " \u6761"
      ] }),
      /* @__PURE__ */ u3(Select, { "aria-label": "\u6BCF\u9875\u8D44\u4EA7\u6570\u91CF", value: String(filters.pageSize), disabled: mutating, options: [25, 50, 100].map((size) => ({ value: String(size), label: size + " / \u9875" })), onChange: (value) => onUpdate({ pageSize: Number(value) }) }),
      /* @__PURE__ */ u3(Button, { className: "compact", disabled: filters.page <= 1 || mutating, onClick: () => onUpdate({ page: filters.page - 1 }), children: "\u4E0A\u4E00\u9875" }),
      /* @__PURE__ */ u3("span", { children: [
        filters.page,
        " / ",
        lastPage
      ] }),
      /* @__PURE__ */ u3(Button, { className: "compact", disabled: filters.page >= lastPage || mutating, onClick: () => onUpdate({ page: filters.page + 1 }), children: "\u4E0B\u4E00\u9875" })
    ] })
  ] });
}
function ImportModal({ projects, error, projectId, count, saving, onProject, onClose, onConfirm }) {
  const close = () => {
    if (!saving) onClose();
  };
  return /* @__PURE__ */ u3(Modal, { title: "\u5BFC\u5165\u5230\u9879\u76EE", busy: saving, onClose: close, footer: /* @__PURE__ */ u3(k, { children: [
    /* @__PURE__ */ u3(Button, { disabled: saving, onClick: close, children: "\u53D6\u6D88" }),
    /* @__PURE__ */ u3(Button, { variant: "primary", loading: saving, disabled: !projectId, onClick: onConfirm, children: "\u5BFC\u5165" })
  ] }), children: [
    /* @__PURE__ */ u3("p", { className: "ad-description", children: [
      "\u5C06\u628A\u9009\u4E2D\u7684 ",
      count,
      " \u6761\u8D44\u4EA7\u5BFC\u5165\u5230\u76EE\u6807\u9879\u76EE\uFF1B\u5DF2\u5B58\u5728\u7684\u8D44\u4EA7\u4F1A\u81EA\u52A8\u8DF3\u8FC7\u3002"
    ] }),
    /* @__PURE__ */ u3(Field, { label: "\u76EE\u6807\u9879\u76EE", error, children: (props) => /* @__PURE__ */ u3(Select, { ...props, value: projectId, disabled: saving || !projects, options: [{ value: "", label: "\u9009\u62E9\u76EE\u6807\u9879\u76EE" }, ...(projects ?? []).map((project) => ({ value: project.id, label: `${project.name}\uFF08${project.code}\uFF09` }))], onChange: onProject }) }),
    projects && !projects.length ? /* @__PURE__ */ u3("p", { className: "ad-muted", children: "\u6682\u65E0\u53EF\u5BFC\u5165\u9879\u76EE\u3002" }) : null
  ] });
}

// frontend-src/dashboard-state.ts
var RUN_REFRESH_INTERVAL_MS = 5e3;
function useRuns(api) {
  const [runs, setRuns] = d2([]);
  const [runsLoading, setRunsLoading] = d2(true);
  const [runsLoaded, setRunsLoaded] = d2(false);
  const [runsError, setRunsError] = d2();
  const requestGeneration = A2(0);
  const requestInFlight = A2();
  const queuedRefresh = A2();
  const loadRuns = q2((queueAfterCurrent = false) => {
    const start = () => {
      const generation = ++requestGeneration.current;
      setRunsLoading(true);
      setRunsError(void 0);
      const request = Promise.resolve().then(async () => {
        try {
          const next = await api.runs();
          if (generation !== requestGeneration.current) return "stale";
          setRuns(next);
          setRunsLoaded(true);
          return "ok";
        } catch (reason) {
          if (generation !== requestGeneration.current) return "stale";
          setRunsError(`\u8BFB\u53D6\u6536\u96C6\u4EFB\u52A1\u5931\u8D25\uFF1A${String(reason)}`);
          return "error";
        } finally {
          if (requestInFlight.current === request) requestInFlight.current = void 0;
          if (generation === requestGeneration.current) setRunsLoading(false);
        }
      });
      requestInFlight.current = request;
      return request;
    };
    const current = requestInFlight.current;
    if (!current) return start();
    if (!queueAfterCurrent) return Promise.resolve("stale");
    if (queuedRefresh.current) return queuedRefresh.current;
    const queued = current.then(() => {
      queuedRefresh.current = void 0;
      return start();
    });
    queuedRefresh.current = queued;
    return queued;
  }, [api]);
  const removeRun = q2((runId) => {
    requestGeneration.current += 1;
    setRuns((current) => current.filter((run) => run.id !== runId));
  }, []);
  return { runs, runsLoading, runsLoaded, runsError, loadRuns, removeRun };
}
function useCollectorSetup(api) {
  const [defaults, setDefaults] = d2();
  const [defaultsReady, setDefaultsReady] = d2(false);
  const [defaultsError, setDefaultsError] = d2();
  const defaultsGeneration = A2(0);
  const [settings, setSettings] = d2();
  const [settingsReady, setSettingsReady] = d2(false);
  const [settingsError, setSettingsError] = d2();
  const settingsGeneration = A2(0);
  const loadDefaults = q2(async () => {
    const generation = ++defaultsGeneration.current;
    setDefaultsReady(false);
    setDefaultsError(void 0);
    try {
      const next = await api.defaults();
      if (generation !== defaultsGeneration.current) return;
      setDefaults(next);
      setDefaultsReady(true);
    } catch (reason) {
      if (generation === defaultsGeneration.current) setDefaultsError(`\u8BFB\u53D6\u4EFB\u52A1\u9ED8\u8BA4\u8BBE\u7F6E\u5931\u8D25\uFF1A${String(reason)}`);
    }
  }, [api]);
  const loadSettings = q2(async () => {
    const generation = ++settingsGeneration.current;
    setSettingsReady(false);
    setSettingsError(void 0);
    try {
      const next = await api.settings();
      if (generation !== settingsGeneration.current) return;
      setSettings(next);
      setSettingsReady(true);
    } catch (reason) {
      if (generation === settingsGeneration.current) setSettingsError(`\u8BFB\u53D6\u8D44\u4EA7\u53D1\u73B0\u8BBE\u7F6E\u5931\u8D25\uFF1A${String(reason)}`);
    }
  }, [api]);
  return { defaults, defaultsReady, defaultsError, settings, settingsReady, settingsError, loadDefaults, loadSettings };
}
function useActiveRunRefresh(runs, loadRuns) {
  y2(() => {
    if (!runs.some((run) => collectionBucket(run.status) === "running")) return;
    const timer = window.setInterval(() => {
      void loadRuns();
    }, RUN_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [loadRuns, runs]);
}
function useDashboardState(api) {
  const runs = useRuns(api);
  const setup = useCollectorSetup(api);
  const refresh = q2(async () => {
    await Promise.all([runs.loadRuns(true), setup.loadDefaults(), setup.loadSettings()]);
  }, [runs.loadRuns, setup.loadDefaults, setup.loadSettings]);
  y2(() => {
    void refresh();
  }, [refresh]);
  useActiveRunRefresh(runs.runs, runs.loadRuns);
  return { ...runs, ...setup, refresh };
}

// frontend-src/execution-process.tsx
var BOTTOM_TOLERANCE_PX = 28;
var ENTRY_FINGERPRINT_SEPARATOR = "\n--- xsec-entry ---\n";
function entriesFor(snapshot) {
  const session = snapshot?.session;
  if (!session) return [];
  const messages = (session.messages ?? []).filter((message) => message.role === "assistant" && Boolean(message.text?.trim() || message.thought?.trim())).map((message, index) => ({ key: `message:${message.message_id}`, sequence: message.sequence ?? index * 2, kind: "message", message }));
  const tools = Object.values(session.active_tool_calls ?? {}).map((tool, index) => ({ key: `tool:${tool.tool_call_id}`, sequence: tool.sequence ?? index * 2 + 1, kind: "tool", tool }));
  return [...messages, ...tools].sort((left, right) => left.sequence - right.sequence);
}
function isNearBottom(node) {
  return node.scrollHeight - node.clientHeight - node.scrollTop <= BOTTOM_TOLERANCE_PX;
}
function displayedMessagePart(value) {
  return value?.trim() || void 0;
}
function entryVersion(entry) {
  if (entry.kind === "message") {
    return JSON.stringify([displayedMessagePart(entry.message.thought), displayedMessagePart(entry.message.text)]);
  }
  const output = entry.tool.content ?? entry.tool.raw_output;
  return JSON.stringify([
    toolLabel(entry.tool),
    entry.tool.status?.trim() || "\u8FDB\u884C\u4E2D",
    entry.tool.raw_input === void 0 ? void 0 : printableToolValue(entry.tool.raw_input),
    output === void 0 ? void 0 : printableToolValue(output)
  ]);
}
function entryFingerprint(entries) {
  return entries.map((entry) => `${entry.key}\0${entryVersion(entry)}`).join(ENTRY_FINGERPRINT_SEPARATOR);
}
function prunePendingKeys(pendingKeys, entries) {
  const currentKeys = new Set(entries.map((entry) => entry.key));
  const count = pendingKeys.size;
  pendingKeys.forEach((key) => {
    if (!currentKeys.has(key)) pendingKeys.delete(key);
  });
  return pendingKeys.size !== count;
}
function ToolDisclosure({ tool }) {
  const output = tool.content ?? tool.raw_output;
  const status = tool.status?.trim() || "\u8FDB\u884C\u4E2D";
  return /* @__PURE__ */ u3("details", { className: "ad-tool", children: [
    /* @__PURE__ */ u3("summary", { children: [
      /* @__PURE__ */ u3("span", { className: "ad-tool-name", children: toolLabel(tool) }),
      /* @__PURE__ */ u3("span", { className: "ad-tool-status", children: status })
    ] }),
    tool.raw_input !== void 0 ? /* @__PURE__ */ u3(ToolValue, { label: "\u8F93\u5165", value: tool.raw_input }) : null,
    output !== void 0 ? /* @__PURE__ */ u3(ToolValue, { label: "\u7ED3\u679C", value: output }) : null
  ] });
}
function ToolValue({ label, value }) {
  return /* @__PURE__ */ u3("div", { className: "ad-tool-value", children: [
    /* @__PURE__ */ u3("strong", { children: label }),
    /* @__PURE__ */ u3("pre", { className: "ad-code", children: printableToolValue(value) })
  ] });
}
function MessageEntry({ message }) {
  return /* @__PURE__ */ u3("article", { className: "ad-message", children: [
    /* @__PURE__ */ u3("header", { className: "ad-sr-only", children: "Agent \u6267\u884C\u8FC7\u7A0B" }),
    message.thought?.trim() ? /* @__PURE__ */ u3("pre", { className: "ad-thought", children: message.thought.trim() }) : null,
    message.text?.trim() ? /* @__PURE__ */ u3("pre", { children: message.text.trim() }) : null
  ] });
}
function useFollowLatest(entries, fingerprint, sessionId, live) {
  const streamRef = A2(null);
  const followingRef = A2(true);
  const priorFingerprintRef = A2();
  const priorVersionsRef = A2(/* @__PURE__ */ new Map());
  const pendingKeysRef = A2(/* @__PURE__ */ new Set());
  const [pendingCount, setPendingCount] = d2(0);
  _2(() => {
    followingRef.current = true;
    priorFingerprintRef.current = void 0;
    priorVersionsRef.current = /* @__PURE__ */ new Map();
    pendingKeysRef.current = /* @__PURE__ */ new Set();
    setPendingCount(0);
  }, [sessionId]);
  _2(() => {
    const changed = priorFingerprintRef.current !== fingerprint;
    const initial = priorFingerprintRef.current === void 0;
    const updatedKeys = entries.filter((entry) => priorVersionsRef.current.get(entry.key) !== entryVersion(entry)).map((entry) => entry.key);
    priorFingerprintRef.current = fingerprint;
    priorVersionsRef.current = new Map(entries.map((entry) => [entry.key, entryVersion(entry)]));
    const pruned = prunePendingKeys(pendingKeysRef.current, entries);
    if (!changed) {
      if (pruned) setPendingCount(pendingKeysRef.current.size);
      return;
    }
    if (!entries.length) {
      if (pruned) setPendingCount(0);
      return;
    }
    const stream = streamRef.current;
    if (live && followingRef.current && stream) stream.scrollTop = stream.scrollHeight;
    const shouldCountUpdates = live && !initial && !followingRef.current;
    if (shouldCountUpdates && updatedKeys.length) {
      updatedKeys.forEach((key) => pendingKeysRef.current.add(key));
    }
    if (pruned || shouldCountUpdates && updatedKeys.length) {
      setPendingCount(pendingKeysRef.current.size);
    }
  }, [entries, fingerprint, live]);
  const jumpToLatest = () => {
    if (streamRef.current) streamRef.current.scrollTop = streamRef.current.scrollHeight;
    followingRef.current = true;
    pendingKeysRef.current = /* @__PURE__ */ new Set();
    setPendingCount(0);
  };
  const onScroll = (event) => {
    followingRef.current = isNearBottom(event.currentTarget);
  };
  return { streamRef, pendingCount, jumpToLatest, onScroll };
}
function ProcessStream({ entries, live, process }) {
  return /* @__PURE__ */ u3(k, { children: [
    /* @__PURE__ */ u3("div", { ref: process.streamRef, className: "ad-process", "aria-live": "polite", "aria-label": "\u8D44\u4EA7\u53D1\u73B0\u5B9E\u65F6\u6267\u884C\u8FC7\u7A0B", onScroll: process.onScroll, children: [
      entries.map((entry) => entry.kind === "tool" ? /* @__PURE__ */ u3(ToolDisclosure, { tool: entry.tool }, entry.key) : /* @__PURE__ */ u3(MessageEntry, { message: entry.message }, entry.key)),
      live ? /* @__PURE__ */ u3("p", { className: "ad-process-live ad-live", children: "\u5B9E\u65F6\u66F4\u65B0\u4E2D" }) : null
    ] }),
    process.pendingCount ? /* @__PURE__ */ u3(Button, { className: "compact ad-new-records", onClick: process.jumpToLatest, children: [
      "\u6709 ",
      process.pendingCount,
      " \u6761\u65B0\u6267\u884C\u8BB0\u5F55\uFF0C\u67E5\u770B\u6700\u65B0"
    ] }) : null
  ] });
}
function ExecutionProcess({ execution, loading, error, live, onRefresh }) {
  const entries = T2(() => entriesFor(execution), [execution]);
  const fingerprint = T2(() => entryFingerprint(entries), [entries]);
  const sessionId = execution?.session?.session_id ?? execution?.run.session_id ?? void 0;
  const process = useFollowLatest(entries, fingerprint, sessionId, live);
  if (error && !entries.length) return /* @__PURE__ */ u3(ErrorState, { error, onRetry: onRefresh });
  if (loading && !execution) return /* @__PURE__ */ u3(EmptyState, { children: "\u6B63\u5728\u8BFB\u53D6\u6267\u884C\u8BB0\u5F55\u2026" });
  if (!execution?.session) return /* @__PURE__ */ u3(EmptyState, { children: live ? "\u6B63\u5728\u521B\u5EFA\u6267\u884C\u4F1A\u8BDD\u2026" : "\u8BE5\u4EFB\u52A1\u672A\u751F\u6210\u53EF\u7528\u7684\u6267\u884C\u4F1A\u8BDD\u3002" });
  if (!entries.length) return /* @__PURE__ */ u3(EmptyState, { children: live ? "\u4F1A\u8BDD\u5DF2\u8FDE\u63A5\uFF0C\u7B49\u5F85\u6267\u884C\u8FC7\u7A0B\u2026" : "\u6682\u65E0\u53EF\u7528\u6267\u884C\u8BB0\u5F55" });
  return /* @__PURE__ */ u3("div", { className: "ad-process-wrap", children: [
    error ? /* @__PURE__ */ u3(ErrorState, { error, onRetry: onRefresh }) : null,
    execution?.truncated ? /* @__PURE__ */ u3(Notice, { children: "\u6267\u884C\u8BB0\u5F55\u5DF2\u6309\u9694\u79BB\u901A\u9053\u5927\u5C0F\u622A\u65AD\uFF1B\u5237\u65B0\u6216\u8BFB\u53D6\u65E5\u5FD7\u53EF\u67E5\u770B\u540E\u7EED\u5185\u5BB9\u3002" }) : null,
    /* @__PURE__ */ u3(ProcessStream, { entries, live, process })
  ] });
}

// frontend-src/collection-console.tsx
var LIVE_REFRESH_INTERVAL_MS = 4e3;
var LIVE_LEGACY_LOG_ID_PREFIX = "legacy-live";
function flow(run) {
  const bucket = collectionBucket(run.status);
  const starting = run.status.trim().toLowerCase() === "starting";
  const terminal = bucket === "completed" || bucket === "failed" || bucket === "cancelled";
  const completed = bucket === "completed";
  const failed = bucket === "failed" || bucket === "cancelled";
  const startupFailed = run.failure_code === "startup_timeout";
  return [
    { title: "\u542F\u52A8\u6536\u96C6 Agent", state: startupFailed ? "failed" : starting ? "active" : "done", text: startupFailed ? "\u542F\u52A8\u8D85\u65F6" : formatTime(run.created_at) },
    { title: `\u67E5\u8BE2 ${providerLabel(run.provider)}`, state: startupFailed || starting ? "skipped" : bucket === "running" && !run.total ? "active" : completed || run.total ? "done" : failed ? "failed" : "pending", text: "\u6309\u6388\u6743\u8303\u56F4\u68C0\u7D22\u8D44\u4EA7" },
    { title: "\u7ED3\u679C\u5165\u5E93", state: startupFailed ? "skipped" : starting ? "pending" : completed || run.total ? "done" : bucket === "running" ? "pending" : failed ? "skipped" : "pending", text: `${run.total} \u6761\u8D44\u4EA7` },
    { title: bucket === "cancelled" ? "\u6536\u96C6\u5DF2\u505C\u6B62" : bucket === "failed" ? "\u6536\u96C6\u5931\u8D25" : "\u6536\u96C6\u5B8C\u6210", state: terminal ? failed ? "failed" : "done" : "pending", text: terminal ? formatTime(run.finished_at) : "\u7B49\u5F85\u4EFB\u52A1\u7ED3\u675F" }
  ];
}
function Logs({ page: page2, error, onMore, onRefresh }) {
  if (!page2?.lines.length) return error ? /* @__PURE__ */ u3(ErrorState, { error, onRetry: onRefresh }) : /* @__PURE__ */ u3(EmptyState, { children: "\u6682\u65E0\u53EF\u7528\u65E5\u5FD7" });
  return /* @__PURE__ */ u3(k, { children: [
    error ? /* @__PURE__ */ u3(ErrorState, { error, onRetry: onRefresh }) : null,
    /* @__PURE__ */ u3("pre", { className: "ad-code", children: page2.lines.map((line) => line.text).join("\n") }),
    page2.truncated ? /* @__PURE__ */ u3(Notice, { children: "\u5F53\u524D\u65E5\u5FD7\u9875\u5DF2\u6309\u9694\u79BB\u901A\u9053\u5927\u5C0F\u622A\u65AD\u3002" }) : null,
    page2.next_cursor ? /* @__PURE__ */ u3(Button, { className: "compact", onClick: onMore, children: "\u8BFB\u53D6\u66F4\u591A\u65E5\u5FD7" }) : null
  ] });
}
function TaskDetails({ run }) {
  return /* @__PURE__ */ u3(Section, { title: "\u4EFB\u52A1\u4FE1\u606F", children: /* @__PURE__ */ u3("dl", { className: "ad-inspector", children: [
    /* @__PURE__ */ u3("dt", { children: "\u4EFB\u52A1 ID" }),
    /* @__PURE__ */ u3("dd", { className: "mono", title: run.id, children: run.id }),
    /* @__PURE__ */ u3("dt", { children: "\u6570\u636E\u6E90" }),
    /* @__PURE__ */ u3("dd", { children: providerLabel(run.provider) }),
    /* @__PURE__ */ u3("dt", { children: "\u72B6\u6001" }),
    /* @__PURE__ */ u3("dd", { children: /* @__PURE__ */ u3(StatusBadge, { status: run.status }) }),
    /* @__PURE__ */ u3("dt", { children: "\u8D44\u4EA7\u6570" }),
    /* @__PURE__ */ u3("dd", { children: run.total }),
    /* @__PURE__ */ u3("dt", { children: "\u521B\u5EFA\u65F6\u95F4" }),
    /* @__PURE__ */ u3("dd", { children: formatTime(run.created_at) }),
    /* @__PURE__ */ u3("dt", { children: "\u66F4\u65B0\u65F6\u95F4" }),
    /* @__PURE__ */ u3("dd", { children: formatTime(run.updated_at) }),
    /* @__PURE__ */ u3("dt", { children: "\u5B8C\u6210\u65F6\u95F4" }),
    /* @__PURE__ */ u3("dd", { children: formatTime(run.finished_at) }),
    /* @__PURE__ */ u3("dt", { children: "\u8017\u65F6" }),
    /* @__PURE__ */ u3("dd", { children: formatDuration(run.created_at, run.finished_at) }),
    /* @__PURE__ */ u3("dt", { children: "\u8BBF\u95EE\u6A21\u5F0F" }),
    /* @__PURE__ */ u3("dd", { children: [
      "\u7EE7\u627F\u6279\u91CF\u9ED8\u8BA4\uFF1A",
      approvalModeLabel(run.approval_mode)
    ] }),
    run.terminal_reason ? /* @__PURE__ */ u3(k, { children: [
      /* @__PURE__ */ u3("dt", { children: "\u7ED3\u7B97\u539F\u56E0" }),
      /* @__PURE__ */ u3("dd", { children: run.terminal_reason })
    ] }) : null,
    run.session_id ? /* @__PURE__ */ u3(k, { children: [
      /* @__PURE__ */ u3("dt", { children: "\u4F1A\u8BDD ID" }),
      /* @__PURE__ */ u3("dd", { className: "mono", children: run.session_id })
    ] }) : null
  ] }) });
}
function ConsoleHeader({ run, mutating, onStop, onOpenAssets, onRefresh, onDelete }) {
  const running = collectionBucket(run.status) === "running";
  return /* @__PURE__ */ u3("header", { className: "ad-console-header", children: [
    /* @__PURE__ */ u3("div", { children: [
      /* @__PURE__ */ u3("div", { className: "ad-run-card-title", children: [
        /* @__PURE__ */ u3("h2", { children: runTitle(run) }),
        /* @__PURE__ */ u3(StatusBadge, { status: run.status })
      ] }),
      /* @__PURE__ */ u3("p", { className: "ad-description", children: [
        providerLabel(run.provider),
        " \xB7 ",
        run.total,
        " \u6761\u8D44\u4EA7 \xB7 ",
        formatDuration(run.created_at, run.finished_at)
      ] })
    ] }),
    /* @__PURE__ */ u3("div", { className: "ad-actions", children: [
      running ? /* @__PURE__ */ u3(Button, { className: "danger", disabled: mutating, onClick: onStop, children: "\u505C\u6B62\u6536\u96C6" }) : null,
      /* @__PURE__ */ u3(Button, { onClick: onOpenAssets, children: [
        "\u67E5\u770B\u8D44\u4EA7",
        run.total ? `\uFF08${run.total}\uFF09` : ""
      ] }),
      /* @__PURE__ */ u3(Button, { size: "icon", "aria-label": "\u5237\u65B0\u4EFB\u52A1\u8BE6\u60C5", title: "\u5237\u65B0\u4EFB\u52A1\u8BE6\u60C5", onClick: onRefresh, children: /* @__PURE__ */ u3(RefreshIcon, {}) }),
      /* @__PURE__ */ u3(Button, { className: "danger", disabled: mutating, onClick: onDelete, children: "\u5220\u9664" })
    ] })
  ] });
}
function logLineKey(line) {
  if (line.identity) return line.identity;
  return `${line.timestamp}\0${line.direction}\0${line.text}`;
}
function logLineCounts(page2) {
  return page2.lines.reduce((counts, line) => {
    const key = logLineKey(line);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return counts;
  }, /* @__PURE__ */ new Map());
}
function mergeLogLines(current, next) {
  const remaining = logLineCounts(current);
  return [...current.lines, ...next.lines.filter((line) => {
    const key = logLineKey(line);
    const count = remaining.get(key) ?? 0;
    if (!count) return true;
    remaining.set(key, count - 1);
    return false;
  })];
}
function hasLogPageGap(current, next) {
  const remaining = logLineCounts(current);
  return next.lines.every((line) => {
    const key = logLineKey(line);
    const count = remaining.get(key) ?? 0;
    if (!count) return true;
    remaining.set(key, count - 1);
    return false;
  });
}
function longestLegacyRun(current, next) {
  let best = { currentStart: 0, nextStart: 0, size: 0 };
  const previousLines = current.lines.slice(0, next.lines.length);
  let previous = Array(next.lines.length).fill(0);
  for (let currentIndex = 0; currentIndex < previousLines.length; currentIndex += 1) {
    const lengths = Array(next.lines.length).fill(0);
    for (let nextIndex = 0; nextIndex < next.lines.length; nextIndex += 1) {
      const currentLine = previousLines[currentIndex];
      const nextLine = next.lines[nextIndex];
      if (!currentLine.legacy || !nextLine.legacy || currentLine.text !== nextLine.text) continue;
      const size = (previous[nextIndex - 1] ?? 0) + 1;
      lengths[nextIndex] = size;
      if (size > best.size) best = { currentStart: currentIndex - size + 1, nextStart: nextIndex - size + 1, size };
    }
    previous = lengths;
  }
  return best;
}
function stabilizeLiveLegacyPage(current, next, identity) {
  if (!next.lines.some((line) => line.legacy)) return next;
  const match = current ? longestLegacyRun(current, next) : { currentStart: 0, nextStart: 0, size: 0 };
  const lines = next.lines.map((line, index) => {
    const offset = index - match.nextStart;
    const prior = offset >= 0 && offset < match.size ? current?.lines[match.currentStart + offset] : void 0;
    return line.legacy && prior?.identity ? { ...line, identity: prior.identity } : line.legacy ? { ...line, identity: `${LIVE_LEGACY_LOG_ID_PREFIX}-${++identity.current}` } : line;
  });
  return { ...next, lines };
}
function updateLatestLogCursor(cursor, current, next, adopt) {
  if (cursor.current === void 0 || adopt || cursor.current === null && current && next.next_cursor && hasLogPageGap(current, next)) cursor.current = next.next_cursor;
}
function mergeLogPage(current, next, cursor, append, mergeLatest) {
  if (append && current) return { ...next, lines: mergeLogLines(current, next), truncated: Boolean(current.truncated || next.truncated) };
  if (mergeLatest && current) return { ...next, lines: mergeLogLines(next, current), next_cursor: cursor ?? null, truncated: Boolean(current.truncated || next.truncated) };
  return next;
}
function useRequestGuard(runId) {
  const selection = A2({ runId, generation: 0, request: 0 });
  if (selection.current.runId !== runId) selection.current = { runId, generation: selection.current.generation + 1, request: 0 };
  return q2(() => {
    const generation = selection.current.generation;
    const request = selection.current.request + 1;
    selection.current.request = request;
    return () => selection.current.runId === runId && selection.current.generation === generation && selection.current.request === request;
  }, [runId]);
}
function useTerminalSnapshot(runId, running, refreshDetails) {
  const previous = A2({ runId, running });
  y2(() => {
    const terminal = previous.current.runId === runId && previous.current.running && !running;
    previous.current = { runId, running };
    if (terminal) void refreshDetails({ adoptLogCursor: true });
  }, [refreshDetails, runId, running]);
}
function useLogStream(api, runId) {
  const [logs, setLogs] = d2();
  const [logsError, setLogsError] = d2();
  const logsRef = A2();
  const logCursor = A2();
  const legacyIdentity = A2(0);
  const logQueue = A2(Promise.resolve());
  const beginLatestLogsRequest = useRequestGuard(runId);
  const beginPagedLogsRequest = useRequestGuard(runId);
  const requestLogs = q2(async ({ cursor, mergeLatest = false, adoptLatestCursor = false, isCurrent }) => {
    if (!runId || !isCurrent()) return "stale";
    setLogsError(void 0);
    try {
      const received = await api.logs(runId, cursor);
      if (!isCurrent()) return "stale";
      const current = logsRef.current;
      const next = mergeLatest ? stabilizeLiveLegacyPage(current, received, legacyIdentity) : received;
      if (cursor) logCursor.current = next.next_cursor;
      else updateLatestLogCursor(logCursor, current, next, adoptLatestCursor);
      const page2 = mergeLogPage(current, next, logCursor.current, Boolean(cursor), mergeLatest);
      logsRef.current = page2;
      setLogs(page2);
      return "ok";
    } catch (reason) {
      if (!isCurrent()) return "stale";
      setLogsError(`\u8BFB\u53D6\u6536\u96C6\u65E5\u5FD7\u5931\u8D25\uFF1A${String(reason)}`);
      return "error";
    }
  }, [api, runId]);
  const enqueueLogs = q2((options, beginRequest) => {
    const operation = logQueue.current.then(() => requestLogs({ ...options, isCurrent: beginRequest() }));
    logQueue.current = operation.then(() => void 0);
    return operation;
  }, [requestLogs]);
  const loadLatestLogs = q2((adoptLatestCursor = false) => enqueueLogs({ mergeLatest: true, adoptLatestCursor }, beginLatestLogsRequest), [beginLatestLogsRequest, enqueueLogs]);
  const loadMoreLogs = q2((cursor) => enqueueLogs({ cursor }, beginPagedLogsRequest), [beginPagedLogsRequest, enqueueLogs]);
  y2(() => {
    logQueue.current = Promise.resolve();
    logCursor.current = void 0;
    legacyIdentity.current = 0;
    logsRef.current = void 0;
    setLogs(void 0);
    setLogsError(void 0);
  }, [runId]);
  return { logs, logsError, loadLatestLogs, loadMoreLogs };
}
function useConsoleContent(api, runId, running) {
  const [execution, setExecution] = d2();
  const [executionLoading, setExecutionLoading] = d2(true);
  const [executionError, setExecutionError] = d2();
  const { logs, logsError, loadLatestLogs, loadMoreLogs } = useLogStream(api, runId);
  const refreshInFlight = A2(false);
  const beginRefreshRequest = useRequestGuard(runId);
  const beginExecutionRequest = useRequestGuard(runId);
  const loadExecution = q2(async (isCurrent = beginExecutionRequest()) => {
    if (!runId || !isCurrent()) return "stale";
    setExecutionLoading(true);
    setExecutionError(void 0);
    try {
      const next = await api.execution(runId);
      if (!isCurrent()) return "stale";
      setExecution(next);
      return "ok";
    } catch (reason) {
      if (!isCurrent()) return "stale";
      setExecutionError(`\u8BFB\u53D6\u6267\u884C\u8FC7\u7A0B\u5931\u8D25\uFF1A${String(reason)}`);
      return "error";
    } finally {
      if (isCurrent()) setExecutionLoading(false);
    }
  }, [api, beginExecutionRequest, runId]);
  const refreshDetails = q2(async ({ supersede = true, adoptLogCursor = false } = {}) => {
    if (!supersede && refreshInFlight.current) return true;
    const isCurrent = beginRefreshRequest();
    refreshInFlight.current = true;
    try {
      const result = await Promise.all([loadExecution(), loadLatestLogs(adoptLogCursor)]);
      if (!isCurrent()) return false;
      const failed = result.includes("error");
      return !failed;
    } finally {
      if (isCurrent()) refreshInFlight.current = false;
    }
  }, [beginRefreshRequest, loadExecution, loadLatestLogs]);
  y2(() => {
    setExecution(void 0);
    setExecutionError(void 0);
    setExecutionLoading(Boolean(runId));
    if (runId) void refreshDetails();
  }, [refreshDetails, runId]);
  y2(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      void refreshDetails({ supersede: false });
    }, LIVE_REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [refreshDetails, running]);
  useTerminalSnapshot(runId, running, refreshDetails);
  return { execution, executionLoading, logs, executionError, logsError, loadMoreLogs, refreshDetails };
}
function CollectionConsole({ api, run, onChanged, onDeleted, onOpenAssets, onOpenSettings }) {
  const [mutating, setMutating] = d2(false);
  const [deleteOpen, setDeleteOpen] = d2(false);
  const [actionError, setActionError] = d2();
  const runId = run?.id;
  const running = run ? collectionBucket(run.status) === "running" : false;
  const stages = T2(() => run ? flow(run) : [], [run]);
  const content = useConsoleContent(api, runId, running);
  y2(() => {
    setActionError(void 0);
  }, [runId]);
  if (!run) return /* @__PURE__ */ u3("section", { className: "ad-console", children: /* @__PURE__ */ u3(EmptyState, { children: "\u9009\u62E9\u5DE6\u4FA7\u6536\u96C6\u4EFB\u52A1\uFF0C\u67E5\u770B\u8303\u56F4\u3001\u65E5\u5FD7\u4E0E\u4EFB\u52A1\u8BE6\u60C5" }) });
  const stop = async () => {
    setMutating(true);
    setActionError(void 0);
    try {
      await api.stop(run.id);
      await onChanged();
    } catch (reason) {
      setActionError(`\u505C\u6B62\u6536\u96C6\u5931\u8D25\uFF1A${String(reason)}`);
    } finally {
      setMutating(false);
    }
  };
  const remove = async () => {
    setMutating(true);
    setActionError(void 0);
    try {
      await api.deleteRun(run.id);
      setDeleteOpen(false);
      onDeleted(run.id);
      await onChanged();
    } catch (reason) {
      setActionError(`\u5220\u9664\u6536\u96C6\u4EFB\u52A1\u5931\u8D25\uFF1A${String(reason)}`);
    } finally {
      setMutating(false);
    }
  };
  const failure = collectionResultDescription(run);
  return /* @__PURE__ */ u3("section", { className: "ad-console", children: [
    /* @__PURE__ */ u3(ConsoleHeader, { run, mutating, onStop: () => void stop(), onOpenAssets: () => onOpenAssets(run.id), onRefresh: () => void content.refreshDetails(), onDelete: () => setDeleteOpen(true) }),
    /* @__PURE__ */ u3("div", { className: "ad-console-body", children: [
      actionError ? /* @__PURE__ */ u3("p", { className: "ad-field-error", children: actionError }) : null,
      failure ? /* @__PURE__ */ u3(Notice, { action: run.failure_code === "missing_configuration" ? /* @__PURE__ */ u3(Button, { className: "compact", onClick: () => void onOpenSettings(), children: "\u6253\u5F00\u8D44\u4EA7\u53D1\u73B0\u8BBE\u7F6E" }) : void 0, children: failure }) : null,
      /* @__PURE__ */ u3("div", { className: "ad-flow", children: stages.map((stage) => /* @__PURE__ */ u3("article", { className: `ad-flow-card ${stage.state}`, children: [
        /* @__PURE__ */ u3(StageMark, { state: stage.state }),
        /* @__PURE__ */ u3("strong", { children: stage.title }),
        /* @__PURE__ */ u3("small", { children: stage.text })
      ] }, stage.title)) }),
      /* @__PURE__ */ u3(Section, { title: "\u5B9E\u65F6\u6267\u884C\u8FC7\u7A0B", actions: running ? /* @__PURE__ */ u3("span", { className: "ad-live", children: "\u5B9E\u65F6\u66F4\u65B0" }) : void 0, children: /* @__PURE__ */ u3(ExecutionProcess, { execution: content.execution, loading: content.executionLoading, error: content.executionError, live: running, onRefresh: () => void content.refreshDetails() }) }),
      /* @__PURE__ */ u3("div", { className: "ad-split", children: [
        /* @__PURE__ */ u3(Section, { title: "\u6388\u6743\u6536\u96C6\u8303\u56F4", children: /* @__PURE__ */ u3("pre", { className: "ad-code", children: run.scope_prompt || "\u672A\u586B\u5199\u8303\u56F4" }) }),
        /* @__PURE__ */ u3(Section, { title: "\u8FDB\u7A0B\u65E5\u5FD7", actions: /* @__PURE__ */ u3(Button, { className: "text compact", onClick: () => void content.refreshDetails(), children: "\u91CD\u65B0\u62C9\u53D6" }), children: /* @__PURE__ */ u3(Logs, { page: content.logs, error: content.logsError, onRefresh: () => void content.refreshDetails(), onMore: () => {
          const cursor = content.logs?.next_cursor;
          if (cursor) void content.loadMoreLogs(cursor);
        } }) })
      ] }),
      /* @__PURE__ */ u3(TaskDetails, { run })
    ] }),
    deleteOpen ? /* @__PURE__ */ u3(ConfirmModal, { title: "\u5220\u9664\u6536\u96C6\u4EFB\u52A1", detail: "\u4F1A\u540C\u65F6\u5220\u9664\u4EFB\u52A1\u7ED1\u5B9A\u7684\u8D44\u4EA7\u6C60\u6761\u76EE\uFF0C\u4E14\u4E0D\u53EF\u6062\u590D\u3002", confirmLabel: "\u5220\u9664", danger: true, busy: mutating, onClose: () => setDeleteOpen(false), onConfirm: () => void remove() }) : null
  ] });
}

// frontend-src/runs-panel.tsx
var STATUS_FILTERS = [
  { key: "all", label: "\u5168\u90E8" },
  { key: "running", label: "\u8FD0\u884C" },
  { key: "completed", label: "\u5B8C\u6210" },
  { key: "failed", label: "\u5931\u8D25" },
  { key: "cancelled", label: "\u5DF2\u505C\u6B62" }
];
function moveIndex(index, length, key) {
  if (!length) return 0;
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  if (key === "ArrowUp") return Math.max(0, index - 1);
  return Math.min(length - 1, index + 1);
}
function RunsPanel({
  api,
  runs,
  loading,
  error,
  selectedRunId,
  filter,
  query,
  onSelect,
  onFilter,
  onQuery,
  onRefresh,
  onStart,
  onOpenAssets,
  onOpenSettings,
  onDeleted
}) {
  const runRefs = A2({});
  const filterRefs = A2({});
  const metrics = T2(() => collectionMetrics(runs), [runs]);
  const visible = T2(() => filterRuns(runs, filter, query), [filter, query, runs]);
  const selected = visible.find((run) => run.id === selectedRunId) ?? visible[0];
  const initialLoading = loading && !runs.length;
  y2(() => {
    if (loading || error) return;
    if (selectedRunId && !visible.some((run) => run.id === selectedRunId)) onSelect(visible[0]?.id);
  }, [error, loading, onSelect, selectedRunId, visible]);
  const activateRun = (run, index, event) => {
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = visible[moveIndex(index, visible.length, event.key)];
    if (!next) return;
    onSelect(next.id);
    runRefs.current[next.id]?.focus();
  };
  const activateFilter = (current, event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const index = STATUS_FILTERS.findIndex((item) => item.key === current);
    const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    const nextIndex = event.key === "Home" ? 0 : event.key === "End" ? STATUS_FILTERS.length - 1 : (index + direction + STATUS_FILTERS.length) % STATUS_FILTERS.length;
    const next = STATUS_FILTERS[nextIndex].key;
    onFilter(next);
    filterRefs.current[next]?.focus();
  };
  return /* @__PURE__ */ u3("section", { className: "ad-runs", children: [
    /* @__PURE__ */ u3("div", { className: "ad-toolbar", children: [
      /* @__PURE__ */ u3("div", { className: "ad-status-tabs", role: "toolbar", "aria-label": "\u6536\u96C6\u4EFB\u52A1\u72B6\u6001\u7B5B\u9009", children: STATUS_FILTERS.map((item) => /* @__PURE__ */ u3(Button, { variant: "ghost", className: `ad-status-tab ${filter === item.key ? "active" : ""}`, type: "button", "aria-pressed": filter === item.key, tabIndex: filter === item.key ? 0 : -1, buttonRef: (node) => {
        filterRefs.current[item.key] = node;
      }, onClick: () => onFilter(item.key), onKeyDown: (event) => activateFilter(item.key, event), children: [
        /* @__PURE__ */ u3("span", { children: item.label }),
        /* @__PURE__ */ u3("strong", { children: item.key === "all" ? runs.length : metrics[item.key] })
      ] }, item.key)) }),
      /* @__PURE__ */ u3(Input, { "aria-label": "\u641C\u7D22\u6536\u96C6\u4EFB\u52A1", className: "ad-search", value: query, placeholder: "\u641C\u7D22\u4EFB\u52A1\u540D / \u8303\u56F4 / \u6570\u636E\u6E90 / ID", onChange: (event) => onQuery(event.currentTarget.value) })
    ] }),
    /* @__PURE__ */ u3("div", { className: "ad-master-detail", children: [
      /* @__PURE__ */ u3("aside", { className: "ad-run-list", "aria-busy": loading, children: [
        initialLoading ? /* @__PURE__ */ u3(EmptyState, { children: "\u6B63\u5728\u8BFB\u53D6\u6536\u96C6\u4EFB\u52A1\u2026" }) : null,
        !initialLoading && error ? /* @__PURE__ */ u3(ErrorState, { error, onRetry: () => void onRefresh() }) : null,
        !initialLoading && !error && !visible.length ? /* @__PURE__ */ u3(EmptyState, { children: runs.length ? "\u6CA1\u6709\u5339\u914D\u7684\u6536\u96C6\u4EFB\u52A1" : /* @__PURE__ */ u3(k, { children: [
          /* @__PURE__ */ u3("p", { children: "\u8FD8\u6CA1\u6709\u6536\u96C6\u4EFB\u52A1" }),
          /* @__PURE__ */ u3(Button, { className: "primary", onClick: onStart, children: "\u542F\u52A8\u8D44\u4EA7\u6536\u96C6" })
        ] }) }) : null,
        !initialLoading ? /* @__PURE__ */ u3("div", { role: "listbox", "aria-label": "\u8D44\u4EA7\u6536\u96C6\u4EFB\u52A1", children: visible.map((run, index) => /* @__PURE__ */ u3(Button, { variant: "ghost", className: `ad-run-card ${run.id === selected?.id ? "active" : ""}`, type: "button", role: "option", "aria-selected": run.id === selected?.id, buttonRef: (node) => {
          runRefs.current[run.id] = node;
        }, onClick: () => onSelect(run.id), onFocus: () => onSelect(run.id), onKeyDown: (event) => activateRun(run, index, event), children: [
          /* @__PURE__ */ u3("span", { className: "ad-run-card-title", children: [
            /* @__PURE__ */ u3("strong", { children: runTitle(run) }),
            /* @__PURE__ */ u3(StatusBadge, { status: run.status })
          ] }),
          /* @__PURE__ */ u3("p", { children: runSubtitle(run) }),
          collectionResultDescription(run) ? /* @__PURE__ */ u3("span", { className: "ad-run-outcome", children: collectionResultDescription(run) }) : null,
          /* @__PURE__ */ u3("span", { className: "ad-metadata", children: [
            /* @__PURE__ */ u3("span", { children: providerLabel(run.provider) }),
            /* @__PURE__ */ u3("span", { children: [
              run.total,
              " \u9879 \xB7 ",
              formatTime(run.updated_at)
            ] })
          ] })
        ] }, run.id)) }) : null
      ] }),
      /* @__PURE__ */ u3(CollectionConsole, { api, run: selected, onChanged: onRefresh, onDeleted, onOpenAssets, onOpenSettings }, selected?.id ?? "empty")
    ] })
  ] });
}

// frontend-src/theme.tsx
var DARK_QUERY = "(prefers-color-scheme: dark)";
var MOTION_QUERY = "(prefers-reduced-motion: reduce)";
var MIN_FONT_SCALE = 0.85;
var MAX_FONT_SCALE = 1.5;
var THEME_NAMES = ["color-mode", "density", "font-scale", "reduced-motion", "content-surface", "window-background", "text-primary"];
var DEFAULT_SETTINGS = { colorMode: "light", density: "comfortable", fontScale: 1, reducedMotion: false };
function channels(value) {
  const text = value.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,8})$/.exec(text)?.[1];
  if (hex && (hex.length === 3 || hex.length === 4)) return [0, 1, 2].map((index) => parseInt(hex[index] + hex[index], 16));
  if (hex && (hex.length === 6 || hex.length === 8)) return [0, 2, 4].map((index) => parseInt(hex.slice(index, index + 2), 16));
  const rgb = /^rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)/.exec(text);
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : void 0;
}
function luminance(value) {
  const rgb = value ? channels(value) : void 0;
  return rgb ? (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255 : void 0;
}
function resolveColorMode(theme, prefersDark) {
  const declared = theme["color-mode"];
  if (declared === "light" || declared === "dark") return declared;
  const surface = luminance(theme["content-surface"]) ?? luminance(theme["window-background"]);
  const text = luminance(theme["text-primary"]);
  if (surface !== void 0 && text !== void 0) return surface < text ? "dark" : "light";
  if (surface !== void 0) return surface < 0.5 ? "dark" : "light";
  if (text !== void 0) return text > 0.5 ? "dark" : "light";
  return prefersDark ? "dark" : "light";
}
function resolveTheme(theme, prefersDark, prefersReducedMotion) {
  const scale = Number(theme["font-scale"]);
  const motion = theme["reduced-motion"];
  return {
    colorMode: resolveColorMode(theme, prefersDark),
    density: theme.density === "compact" ? "compact" : "comfortable",
    fontScale: Number.isFinite(scale) && scale > 0 ? Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, scale)) : DEFAULT_SETTINGS.fontScale,
    reducedMotion: motion === "true" || motion !== "false" && prefersReducedMotion
  };
}
function documentTheme() {
  const style = getComputedStyle(document.documentElement);
  return Object.fromEntries(THEME_NAMES.map((name) => [name, style.getPropertyValue("--xsec-" + name).trim()]).filter(([, value]) => value));
}
function readTheme(theme) {
  return resolveTheme(theme, window.matchMedia(DARK_QUERY).matches, window.matchMedia(MOTION_QUERY).matches);
}
var ThemeContext = Q(DEFAULT_SETTINGS);
function useThemeSettings() {
  return x2(ThemeContext);
}
function PluginTheme({ host, children }) {
  const [settings, setSettings] = d2(() => readTheme(documentTheme()));
  _2(() => {
    const subscription = host.onTheme((theme) => setSettings(readTheme({ ...documentTheme(), ...theme })));
    return () => subscription.dispose();
  }, [host]);
  y2(() => {
    const queries = [window.matchMedia(DARK_QUERY), window.matchMedia(MOTION_QUERY)];
    const refresh = () => setSettings(readTheme(documentTheme()));
    queries.forEach((query) => query.addEventListener("change", refresh));
    return () => queries.forEach((query) => query.removeEventListener("change", refresh));
  }, []);
  return /* @__PURE__ */ u3(ThemeContext.Provider, { value: settings, children: /* @__PURE__ */ u3("div", { className: "xui-root", "data-xui": "", "data-xui-theme": settings.colorMode, "data-xui-density": settings.density, "data-xui-motion": settings.reducedMotion ? "reduced" : "full", lang: "zh-CN", style: `--xui-font-scale:${settings.fontScale}`, children }) });
}

// frontend-src/app.tsx
function providerConfigured(settings, provider, prompt) {
  if (provider === "hunter") return settings.hunterApiKeyConfigured && Boolean(settings.hunterApiBaseUrl.trim());
  return settings.fofaApiKeyConfigured && Boolean(settings.fofaApiBaseUrl.trim()) && (!fofaScopeRequiresTianyan(prompt) || settings.tianyanApiKeyConfigured);
}
function buildSyncKey(snapshot, dirty) {
  return `${dirty ? "1" : "0"}\0${JSON.stringify(snapshot)}`;
}
function useRouteRecycleSync({ host, registerSerializer, snapshot, dirty, shouldSyncInitial }) {
  const snapshotRef = A2(snapshot);
  snapshotRef.current = snapshot;
  const lastSyncedKeyRef = A2(shouldSyncInitial ? void 0 : buildSyncKey(snapshot, dirty));
  _2(() => {
    if (!registerSerializer) return;
    return registerSerializer(() => snapshotRef.current);
  }, [registerSerializer]);
  y2(() => {
    const key = buildSyncKey(snapshot, dirty);
    if (key === lastSyncedKeyRef.current) return;
    lastSyncedKeyRef.current = key;
    writeHostState(host, snapshot, { dirty });
  }, [dirty, host, snapshot]);
}
function useRouteViewState(host, registerSerializer) {
  const initialRef = A2();
  if (!initialRef.current) {
    const projectId2 = extractContextProjectId(host.context);
    const raw = readHostState(host);
    const restored2 = restoreRouteState(raw, projectId2);
    initialRef.current = { projectId: projectId2, restored: restored2, hadCorruptRaw: raw !== void 0 && restored2 === void 0 };
  }
  const { projectId, restored, hadCorruptRaw } = initialRef.current;
  const [tab, setTab] = d2(() => restored?.tab ?? "runs");
  const [selectedRunId, setSelectedRunId] = d2(() => restored?.selectedRunId);
  const [assetRunId, setAssetRunId] = d2(() => restored?.assetRunId);
  const [filter, setFilter] = d2(() => restored?.runFilter ?? "all");
  const [query, setQuery] = d2(() => restored?.query ?? "");
  const [assetFilters, setAssetFilters] = d2(() => restored?.assetFilters ?? { ...INITIAL_ASSET_FILTERS, runId: restored?.assetRunId });
  const [collectDraft, setCollectDraft] = d2(() => restored?.collectDraft ?? EMPTY_COLLECT_DRAFT);
  const snapshot = T2(() => createRouteStateSnapshot({
    projectId,
    tab,
    runFilter: filter,
    query,
    selectedRunId,
    assetRunId,
    assetFilters,
    collectDraft
  }), [assetFilters, assetRunId, collectDraft, filter, projectId, query, selectedRunId, tab]);
  const dirty = isCollectDraftDirty(collectDraft);
  useRouteRecycleSync({ host, registerSerializer, snapshot, dirty, shouldSyncInitial: dirty || hadCorruptRaw });
  return {
    tab,
    setTab,
    selectedRunId,
    setSelectedRunId,
    assetRunId,
    setAssetRunId,
    filter,
    setFilter,
    query,
    setQuery,
    assetFilters,
    setAssetFilters,
    collectDraft,
    setCollectDraft
  };
}
function DashboardHeader({ metrics, onOpenCollect, onRefresh }) {
  return /* @__PURE__ */ u3("header", { className: "ad-header", children: [
    /* @__PURE__ */ u3("div", { className: "ad-header-copy", children: [
      /* @__PURE__ */ u3("h1", { className: "ad-title", children: "\u8D44\u4EA7\u53D1\u73B0" }),
      /* @__PURE__ */ u3("div", { className: "ad-kpis", children: [
        /* @__PURE__ */ u3("span", { className: metrics.running ? "live" : "", children: [
          "\u8FD0\u884C ",
          /* @__PURE__ */ u3("strong", { children: metrics.running })
        ] }),
        /* @__PURE__ */ u3("span", { children: [
          "\u5B8C\u6210 ",
          /* @__PURE__ */ u3("strong", { children: metrics.completed })
        ] }),
        /* @__PURE__ */ u3("span", { className: metrics.failed ? "failed" : "", children: [
          "\u5931\u8D25 ",
          /* @__PURE__ */ u3("strong", { children: metrics.failed })
        ] }),
        /* @__PURE__ */ u3("span", { children: [
          "\u8D44\u4EA7 ",
          /* @__PURE__ */ u3("strong", { children: metrics.assets })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ u3("div", { className: "ad-actions", children: [
      /* @__PURE__ */ u3(Button, { onClick: onRefresh, children: [
        /* @__PURE__ */ u3(RefreshIcon, {}),
        "\u5237\u65B0"
      ] }),
      /* @__PURE__ */ u3(Button, { className: "primary", onClick: onOpenCollect, children: [
        /* @__PURE__ */ u3(PlusIcon, {}),
        "\u542F\u52A8\u8D44\u4EA7\u6536\u96C6"
      ] })
    ] })
  ] });
}
function AssetDiscoveryApp({ api, host, registerSerializer }) {
  const dashboard = useDashboardState(api);
  const { colorMode } = useThemeSettings();
  const state = useRouteViewState(host, registerSerializer);
  const [notice, setNotice] = d2();
  const metrics = T2(() => collectionMetrics(dashboard.runs), [dashboard.runs]);
  const openAssets = q2((runId) => {
    state.setAssetRunId(runId);
    state.setAssetFilters((current) => ({ ...current, runId, page: 1 }));
    state.setTab("assets");
  }, [state.setAssetFilters, state.setAssetRunId, state.setTab]);
  const openSettings = q2(async () => {
    await api.openSettings();
  }, [api]);
  const openCollect = q2(() => {
    const provider = dashboard.settings?.provider === "fofa" ? "fofa" : "hunter";
    state.setCollectDraft({ ...EMPTY_COLLECT_DRAFT, open: true, provider });
  }, [dashboard.settings, state.setCollectDraft]);
  const closeCollect = q2(() => {
    state.setCollectDraft(EMPTY_COLLECT_DRAFT);
  }, [state.setCollectDraft]);
  const startCollection = q2(async (input) => {
    const result = await api.start(input);
    const runId = result.collection_run_id || result.run_id || result.process.id;
    state.setFilter("all");
    state.setTab("runs");
    state.setCollectDraft(EMPTY_COLLECT_DRAFT);
    const loadState = await dashboard.loadRuns(true);
    if (loadState === "ok") state.setSelectedRunId(runId);
    setNotice(`\u8D44\u4EA7\u6536\u96C6\u5DF2\u542F\u52A8\uFF08\u4EFB\u52A1 ID\uFF1A${runId}\uFF09`);
  }, [api, dashboard.loadRuns, state.setCollectDraft, state.setFilter, state.setSelectedRunId, state.setTab]);
  y2(() => {
    if (!dashboard.runsLoaded || dashboard.runsLoading) return;
    if (!state.assetRunId || dashboard.runs.some((run) => run.id === state.assetRunId)) return;
    state.setAssetRunId(void 0);
    state.setAssetFilters((current) => current.runId ? { ...current, runId: void 0, page: 1 } : current);
  }, [dashboard.runs, dashboard.runsLoaded, dashboard.runsLoading, state.assetRunId, state.setAssetFilters, state.setAssetRunId]);
  return /* @__PURE__ */ u3("main", { className: "ad-app", "data-color-mode": colorMode, children: [
    /* @__PURE__ */ u3(DashboardHeader, { metrics, onOpenCollect: openCollect, onRefresh: () => void dashboard.refresh() }),
    notice ? /* @__PURE__ */ u3("p", { className: "ad-toast", role: "status", children: notice }) : null,
    /* @__PURE__ */ u3(Tabs, { label: "\u8D44\u4EA7\u53D1\u73B0\u9875\u9762", value: state.tab, onValueChange: (value) => {
      if (value !== "runs" && value !== "assets") throw new Error("Invalid asset discovery tab");
      state.setTab(value);
    }, items: [
      { value: "runs", label: `\u6536\u96C6\u64CD\u4F5C\u53F0${metrics.running ? ` \xB7 ${metrics.running}` : ""}`, content: /* @__PURE__ */ u3(RunsPanel, { api, runs: dashboard.runs, loading: dashboard.runsLoading, error: dashboard.runsError, selectedRunId: state.selectedRunId, filter: state.filter, query: state.query, onSelect: state.setSelectedRunId, onDeleted: (runId) => {
        dashboard.removeRun(runId);
        state.setSelectedRunId(void 0);
      }, onFilter: state.setFilter, onQuery: state.setQuery, onRefresh: async () => {
        await dashboard.loadRuns(true);
      }, onStart: openCollect, onOpenAssets: openAssets, onOpenSettings: openSettings }) },
      { value: "assets", label: `\u8D44\u4EA7\u6C60 \xB7 ${metrics.assets}`, content: /* @__PURE__ */ u3(AssetPool, { api, runs: dashboard.runs, selectedRunId: state.assetRunId, filters: state.assetFilters, onFilters: state.setAssetFilters, onSelectedRunId: state.setAssetRunId }) }
    ] }),
    state.collectDraft.open ? /* @__PURE__ */ u3(CollectModal, { draft: state.collectDraft, settings: dashboard.settings, settingsReady: dashboard.settingsReady, settingsError: dashboard.settingsError, defaults: dashboard.defaults, defaultsReady: dashboard.defaultsReady, defaultsError: dashboard.defaultsError, onDraftChange: state.setCollectDraft, onClose: closeCollect, onOpenSettings: openSettings, onStart: startCollection }) : null
  ] });
}
function CollectFields({ provider, prompt, name, workdir, saving, onProvider, onPrompt, onName, onWorkdir }) {
  return /* @__PURE__ */ u3(k, { children: [
    /* @__PURE__ */ u3(Field, { label: "\u4EFB\u52A1\u540D\u79F0\uFF08\u53EF\u9009\uFF09", children: (props) => /* @__PURE__ */ u3(Input, { ...props, value: name, disabled: saving, onChange: (event) => onName(event.currentTarget.value), placeholder: "\u7559\u7A7A\u5219\u81EA\u52A8\u751F\u6210" }) }),
    /* @__PURE__ */ u3(Field, { label: "\u6536\u96C6\u6570\u636E\u6E90", children: (props) => /* @__PURE__ */ u3(Select, { ...props, value: provider, disabled: saving, options: [{ value: "hunter", label: "\u9E70\u56FE Hunter\uFF08\u901A\u914D\u7B26\u57DF\u540D / HackerOne\uFF09" }, { value: "fofa", label: "FOFA + \u5929\u773C\u67E5\uFF08\u4F01\u4E1A\u540D\u79F0 / \u901A\u914D\u7B26\u57DF\u540D\uFF09" }], onChange: (value) => {
      if (value !== "hunter" && value !== "fofa") throw new Error("Invalid collector provider");
      onProvider(value);
    } }) }),
    /* @__PURE__ */ u3(Field, { label: "\u6388\u6743\u6536\u96C6\u8303\u56F4", children: (props) => /* @__PURE__ */ u3(Textarea, { ...props, className: "ad-textarea", value: prompt, disabled: saving, onChange: (event) => onPrompt(event.currentTarget.value), placeholder: "https://hackerone.com/example\n*.example.com" }) }),
    /* @__PURE__ */ u3(Field, { label: "\u5DE5\u4F5C\u76EE\u5F55\uFF08\u53EF\u9009\uFF09", children: (props) => /* @__PURE__ */ u3(Input, { ...props, value: workdir, disabled: saving, onChange: (event) => onWorkdir(event.currentTarget.value), placeholder: "\u7559\u7A7A\u5219\u4F7F\u7528\u5168\u5C40\u914D\u7F6E" }) })
  ] });
}
function CollectModal({ draft, settings, settingsReady, settingsError, defaults, defaultsReady, defaultsError, onDraftChange, onClose, onOpenSettings, onStart }) {
  const provider = draft.provider ?? (settings?.provider === "fofa" ? "fofa" : "hunter");
  const [saving, setSaving] = d2(false);
  const [error, setError] = d2();
  y2(() => {
    if (draft.providerTouched || !settings) return;
    const nextProvider = settings.provider === "fofa" ? "fofa" : "hunter";
    if (draft.provider !== nextProvider) onDraftChange((current) => ({ ...current, provider: nextProvider }));
  }, [draft.provider, draft.providerTouched, onDraftChange, settings]);
  const settingsUnavailable = !settingsReady || !settings;
  const configurationIncomplete = !settings || !providerConfigured(settings, provider, draft.prompt);
  const close = () => {
    if (!saving) onClose();
  };
  const openSettings = async () => {
    try {
      await onOpenSettings();
      onClose();
    } catch (reason) {
      setError(`\u6253\u5F00\u63D2\u4EF6\u8BBE\u7F6E\u5931\u8D25\uFF1A${String(reason)}`);
    }
  };
  const start = async () => {
    const normalizedPrompt = normalizeCollectorScope(draft.prompt);
    const scopeError = validateCollectorScope(provider, normalizedPrompt);
    if (scopeError) return setError(scopeError);
    if (settingsUnavailable) return setError(settingsError || "\u8D44\u4EA7\u53D1\u73B0\u8BBE\u7F6E\u5C1A\u672A\u8BFB\u53D6\u6210\u529F\u3002");
    if (configurationIncomplete) return setError("\u5F53\u524D\u6570\u636E\u6E90\u914D\u7F6E\u4E0D\u5B8C\u6574\uFF0C\u8BF7\u5148\u5B8C\u6210\u63D2\u4EF6\u8BBE\u7F6E\u3002");
    if (!defaultsReady || !defaults) return setError(defaultsError || "\u4EFB\u52A1\u9ED8\u8BA4\u8BBE\u7F6E\u5C1A\u672A\u8BFB\u53D6\u6210\u529F\u3002");
    setSaving(true);
    setError(void 0);
    try {
      await onStart({ prompt: normalizedPrompt, name: draft.name.trim() || void 0, provider, workdir: draft.workdir.trim() || void 0 });
    } catch (reason) {
      setError(`\u542F\u52A8\u8D44\u4EA7\u6536\u96C6\u5931\u8D25\uFF1A${String(reason)}`);
    } finally {
      setSaving(false);
    }
  };
  return /* @__PURE__ */ u3(Modal, { title: "\u542F\u52A8\u8D44\u4EA7\u6536\u96C6", busy: saving, onClose: close, footer: /* @__PURE__ */ u3(k, { children: [
    /* @__PURE__ */ u3(Button, { disabled: saving, onClick: close, children: "\u53D6\u6D88" }),
    /* @__PURE__ */ u3(Button, { className: "primary", loading: saving, disabled: settingsUnavailable || configurationIncomplete || !defaultsReady || !defaults, onClick: () => void start(), children: "\u542F\u52A8" })
  ] }), children: [
    /* @__PURE__ */ u3(CollectFields, { provider, prompt: draft.prompt, name: draft.name, workdir: draft.workdir, saving, onProvider: (value) => onDraftChange((current) => ({ ...current, provider: value, providerTouched: true })), onPrompt: (value) => onDraftChange((current) => ({ ...current, prompt: value })), onName: (value) => onDraftChange((current) => ({ ...current, name: value })), onWorkdir: (value) => onDraftChange((current) => ({ ...current, workdir: value })) }),
    /* @__PURE__ */ u3("p", { className: "ad-muted ad-form-note", children: [
      "\u8BBF\u95EE\u6A21\u5F0F\uFF1A",
      defaultsReady && defaults ? `\u7EE7\u627F\u6279\u91CF\u9ED8\u8BA4\uFF1A${approvalModeLabel(defaults.approval_mode)}` : defaultsError ? "\u4EFB\u52A1\u9ED8\u8BA4\u8BBE\u7F6E\u4E0D\u53EF\u7528" : "\u6B63\u5728\u8BFB\u53D6\u4EFB\u52A1\u9ED8\u8BA4\u8BBE\u7F6E\u2026"
    ] }),
    configurationIncomplete ? /* @__PURE__ */ u3(Notice, { action: /* @__PURE__ */ u3(Button, { className: "compact", disabled: saving, onClick: () => void openSettings(), children: "\u524D\u5F80\u63D2\u4EF6\u8BBE\u7F6E" }), children: "\u5F53\u524D\u6570\u636E\u6E90\u914D\u7F6E\u4E0D\u5B8C\u6574\uFF0C\u65E0\u6CD5\u542F\u52A8\u6536\u96C6\u4EFB\u52A1\u3002" }) : null,
    settingsError ? /* @__PURE__ */ u3("p", { className: "ad-field-error", children: settingsError }) : null,
    defaultsError ? /* @__PURE__ */ u3("p", { className: "ad-field-error", children: defaultsError }) : null,
    error ? /* @__PURE__ */ u3("p", { className: "ad-field-error", children: error }) : null
  ] });
}

// frontend-src/host.ts
var ASSET_PAGE_LIMIT = 100;
function asArray(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object" && Array.isArray(value.items)) {
    return value.items;
  }
  throw new Error("Host RPC \u8FD4\u56DE\u4E86\u65E0\u6548\u5217\u8868\u6570\u636E");
}
function asRecord(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Host RPC \u8FD4\u56DE\u4E86\u65E0\u6548\u5BF9\u8C61\u6570\u636E");
  return value;
}
function asExecutionLine(value, index, cursor) {
  if (typeof value === "string") {
    const line2 = { timestamp: 0, direction: "process", text: value, legacy: true };
    return cursor ? { ...line2, identity: `legacy-page-${cursor}-${index}` } : line2;
  }
  const line = asRecord(value);
  if (typeof line.timestamp !== "number" || !Number.isFinite(line.timestamp) || typeof line.text !== "string") throw new Error("Host RPC \u8FD4\u56DE\u4E86\u65E0\u6548\u65E5\u5FD7\u884C");
  if (line.direction !== "client_to_agent" && line.direction !== "agent_to_client" && line.direction !== "process") throw new Error("Host RPC \u8FD4\u56DE\u4E86\u65E0\u6548\u65E5\u5FD7\u65B9\u5411");
  return { timestamp: line.timestamp, direction: line.direction, text: line.text };
}
function asExecutionLogPage(value, cursor) {
  const page2 = asRecord(value);
  if (!Array.isArray(page2.lines) || page2.next_cursor !== null && typeof page2.next_cursor !== "string") throw new Error("Host RPC \u8FD4\u56DE\u4E86\u65E0\u6548\u65E5\u5FD7\u9875");
  if (page2.truncated !== void 0 && typeof page2.truncated !== "boolean") throw new Error("Host RPC \u8FD4\u56DE\u4E86\u65E0\u6548\u65E5\u5FD7\u622A\u65AD\u72B6\u6001");
  return { lines: page2.lines.map((line, index) => asExecutionLine(line, index, cursor)), next_cursor: page2.next_cursor, truncated: page2.truncated };
}
function createRunApi(host) {
  return {
    async defaults() {
      return asRecord(await host.request("host.workspace.session.get", {}));
    },
    async runs() {
      return asArray(await host.request("xsec.asset-discovery.runs.list", {}));
    },
    async start(input) {
      return asRecord(await host.request("xsec.asset-discovery.runs.start", input));
    },
    async stop(runId) {
      return host.request("xsec.asset-discovery.runs.stop", { runId });
    },
    async deleteRun(runId) {
      return host.request("xsec.asset-discovery.runs.delete", { runId });
    },
    async execution(runId) {
      return asRecord(await host.request("xsec.asset-discovery.runs.execution.get", { runId }));
    },
    async logs(runId, cursor) {
      return asExecutionLogPage(await host.request("host.subagents.get", {
        subagentId: runId,
        cursor,
        limit: 50
      }), cursor);
    }
  };
}
function createAssetApi(host) {
  return {
    async assets(filters) {
      const offset = (filters.page - 1) * filters.pageSize;
      return asRecord(await host.request("host.project.assets.list", {
        filter: {
          runId: filters.runId,
          provider: filters.provider,
          query: filters.query,
          importedOnly: filters.importedOnly,
          offset,
          limit: Math.min(filters.pageSize, ASSET_PAGE_LIMIT)
        }
      }));
    },
    async projects() {
      return asArray(await host.request("host.project.list", {}));
    },
    async importAssets(ids, projectId) {
      return asRecord(
        await host.request("host.project.assets.import", {
          projectId,
          source: "asset-discovery",
          assets: ids.map((id) => ({ id }))
        })
      );
    },
    async deleteAssets(ids) {
      return asRecord(await host.request("host.project.assets.delete", { ids }));
    }
  };
}
function createSettingsApi(host) {
  return {
    async settings() {
      const res = asRecord(await host.request("host.config.get", { key: "settings" }));
      return res.value && typeof res.value === "object" && !Array.isArray(res.value) ? res.value : res;
    },
    async saveSettings(input) {
      const res = asRecord(await host.request("host.config.set", { key: "settings", value: input }));
      return res.value && typeof res.value === "object" && !Array.isArray(res.value) ? res.value : res;
    },
    async saveCredential(kind, value) {
      return host.request("host.secrets.set", { slot: `${kind}-api-key`, value });
    },
    async clearCredential(kind) {
      return host.request("host.secrets.delete", { slot: `${kind}-api-key` });
    },
    async openSettings() {
      return host.request("host.workspace.tool.open", { toolId: "asset-discovery" });
    }
  };
}
function createAssetDiscoveryApi(host) {
  return {
    ...createRunApi(host),
    ...createAssetApi(host),
    ...createSettingsApi(host)
  };
}

// frontend-src/settings.tsx
function normalizedDraft(draft) {
  return {
    provider: draft.provider,
    hunterApiBaseUrl: draft.hunterApiBaseUrl.trim(),
    fofaApiBaseUrl: draft.fofaApiBaseUrl.trim(),
    hunterSkillPath: draft.hunterSkillPath.trim(),
    fofaSkillPath: draft.fofaSkillPath.trim()
  };
}
function useSettingsReader(api, initialRestoredDraft) {
  const [settings, setSettings] = d2();
  const [draft, setDraft] = d2();
  const [isSettingsReady, setSettingsReady] = d2(false);
  const [loading, setLoading] = d2(true);
  const [error, setError] = d2();
  const [notice, setNotice] = d2();
  const requestGeneration = A2(0);
  const pendingRestoredRef = A2(initialRestoredDraft);
  const load = q2(async (replaceDraft = true) => {
    const generation = ++requestGeneration.current;
    let settingsReady = false;
    setLoading(true);
    setSettingsReady(false);
    try {
      const next = await api.settings();
      if (generation !== requestGeneration.current) return false;
      setSettings(next);
      const pendingRestored = replaceDraft ? pendingRestoredRef.current : void 0;
      if (replaceDraft) pendingRestoredRef.current = void 0;
      setDraft((current) => pendingRestored ? mergeRestoredSettingsDraft(next, pendingRestored) : replaceDraft || !current ? settingsDraftFrom(next) : current);
      setError(void 0);
      settingsReady = true;
    } catch (reason) {
      if (generation === requestGeneration.current) setError(`\u8BFB\u53D6\u8D44\u4EA7\u53D1\u73B0\u8BBE\u7F6E\u5931\u8D25\uFF1A${String(reason)}`);
    } finally {
      if (generation === requestGeneration.current) {
        setSettingsReady(settingsReady);
        setLoading(false);
      }
    }
    if (!settingsReady) return false;
    return true;
  }, [api]);
  y2(() => {
    void load();
  }, [load]);
  const update = (key, value) => {
    setDraft((current) => current ? { ...current, [key]: value } : current);
  };
  return {
    settings,
    draft,
    isSettingsReady,
    loading,
    error,
    notice,
    pendingRestoredRef,
    load,
    update,
    setSettings,
    setDraft,
    setError,
    setNotice
  };
}
function computeSettingsSnapshot(settings, draft, pendingRestored) {
  if (settings && draft) {
    return isSettingsDraftDirty(settings, draft) ? createSettingsStateSnapshot(draft) : void 0;
  }
  if (pendingRestored) {
    return { version: RECYCLE_STATE_VERSION, kind: "settings", draftFields: pendingRestored };
  }
  return void 0;
}
function useSettingsRecycleSync({ host, registerSerializer, settings, draft, pendingRestoredRef, hadRawState }) {
  const snapshot = computeSettingsSnapshot(settings, draft, pendingRestoredRef.current);
  const snapshotRef = A2(snapshot);
  snapshotRef.current = snapshot;
  const lastSentRef = A2(hadRawState ? "__initial__" : void 0);
  _2(() => {
    if (!registerSerializer) return;
    return registerSerializer(() => snapshotRef.current);
  }, [registerSerializer]);
  y2(() => {
    if (!settings || !draft) return;
    if (snapshot) {
      const serialized = JSON.stringify(snapshot);
      if (lastSentRef.current === serialized) return;
      lastSentRef.current = serialized;
      writeHostState(host, snapshot, { dirty: true });
      return;
    }
    if (lastSentRef.current !== void 0) {
      lastSentRef.current = void 0;
      writeHostState(host, void 0, { dirty: false });
    }
  }, [draft, host, settings, snapshot]);
  return q2(() => {
    snapshotRef.current = void 0;
    lastSentRef.current = void 0;
    writeHostState(host, void 0, { dirty: false });
  }, [host]);
}
function useSettingsSave({ api, draft, settingsReady, setSettings, setDraft, setError, setNotice, onSaved }) {
  const [saving, setSaving] = d2(false);
  const save = async () => {
    if (!settingsReady || !draft) return;
    setSaving(true);
    setError(void 0);
    setNotice(void 0);
    try {
      const next = await api.saveSettings(normalizedDraft(draft));
      setSettings(next);
      setDraft(settingsDraftFrom(next));
      onSaved();
      setNotice("\u8BBE\u7F6E\u5DF2\u4FDD\u5B58\uFF1B\u65B0\u7684\u6536\u96C6\u4EFB\u52A1\u5C06\u4F7F\u7528\u8FD9\u4E9B\u9ED8\u8BA4\u503C\u3002");
    } catch (reason) {
      setError(`\u4FDD\u5B58\u8D44\u4EA7\u53D1\u73B0\u8BBE\u7F6E\u5931\u8D25\uFF1A${String(reason)}`);
    } finally {
      setSaving(false);
    }
  };
  return { saving, save };
}
function useCredentials({ api, refresh, settingsReady, setError, setNotice }) {
  const [credentials, setCredentials] = d2({ hunter: "", fofa: "", tianyan: "" });
  const [saving, setSaving] = d2(false);
  const [clearKind, setClearKind] = d2();
  const setCredential = (kind, value) => setCredentials((current) => ({ ...current, [kind]: value }));
  const save = async (kind) => {
    if (!settingsReady) return;
    const value = credentials[kind].trim();
    if (!value) return setError("\u8BF7\u8F93\u5165\u8981\u4FDD\u5B58\u7684\u5BC6\u94A5\u3002");
    setSaving(true);
    setError(void 0);
    setNotice(void 0);
    try {
      await api.saveCredential(kind, value);
      setCredentials((current) => ({ ...current, [kind]: "" }));
      await refresh();
      setNotice("\u5BC6\u94A5\u5DF2\u4FDD\u5B58\u5230\u7CFB\u7EDF\u5BC6\u94A5\u5E93\u3002");
    } catch (reason) {
      setError(`\u4FDD\u5B58\u5BC6\u94A5\u5931\u8D25\uFF1A${String(reason)}`);
    } finally {
      setSaving(false);
    }
  };
  const clear = async () => {
    if (!settingsReady || !clearKind) return;
    setSaving(true);
    setError(void 0);
    setNotice(void 0);
    try {
      await api.clearCredential(clearKind);
      setClearKind(void 0);
      await refresh();
      setNotice("\u5BC6\u94A5\u5DF2\u6E05\u9664\u3002");
    } catch (reason) {
      setError(`\u6E05\u9664\u5BC6\u94A5\u5931\u8D25\uFF1A${String(reason)}`);
    } finally {
      setSaving(false);
    }
  };
  return { credentials, saving, clearKind, setCredential, save, clear, setClearKind };
}
function SettingsFields({ draft, disabled, onUpdate }) {
  return /* @__PURE__ */ u3(k, { children: [
    /* @__PURE__ */ u3(Field, { label: "\u9ED8\u8BA4\u6536\u96C6\u6570\u636E\u6E90", children: (props) => /* @__PURE__ */ u3(Select, { ...props, value: draft.provider, disabled, options: [{ value: "hunter", label: "\u9E70\u56FE Hunter" }, { value: "fofa", label: "FOFA + \u5929\u773C\u67E5" }], onChange: (value) => {
      if (value !== "hunter" && value !== "fofa") throw new Error("Invalid collector provider");
      onUpdate("provider", value);
    } }) }),
    /* @__PURE__ */ u3(Field, { label: "\u9E70\u56FE API Host", children: (props) => /* @__PURE__ */ u3(Input, { ...props, value: draft.hunterApiBaseUrl, disabled, onChange: (event) => onUpdate("hunterApiBaseUrl", event.currentTarget.value) }) }),
    /* @__PURE__ */ u3(Field, { label: "FOFA API Host", children: (props) => /* @__PURE__ */ u3(Input, { ...props, value: draft.fofaApiBaseUrl, disabled, onChange: (event) => onUpdate("fofaApiBaseUrl", event.currentTarget.value) }) }),
    /* @__PURE__ */ u3(Field, { label: "\u9E70\u56FE Skill \u8DEF\u5F84\uFF08\u53EF\u9009\uFF09", children: (props) => /* @__PURE__ */ u3(Input, { ...props, value: draft.hunterSkillPath, disabled, onChange: (event) => onUpdate("hunterSkillPath", event.currentTarget.value) }) }),
    /* @__PURE__ */ u3(Field, { label: "FOFA Skill \u8DEF\u5F84\uFF08\u53EF\u9009\uFF09", children: (props) => /* @__PURE__ */ u3(Input, { ...props, value: draft.fofaSkillPath, disabled, onChange: (event) => onUpdate("fofaSkillPath", event.currentTarget.value) }) })
  ] });
}
function Credential({ name, kind, value, isConfigured, disabled, onChange, onSave, onClear }) {
  return /* @__PURE__ */ u3(Field, { label: /* @__PURE__ */ u3("span", { className: "ad-credential-label", children: [
    name,
    /* @__PURE__ */ u3(Badge, { tone: isConfigured ? "success" : "neutral", children: isConfigured ? "\u5DF2\u914D\u7F6E" : "\u672A\u914D\u7F6E" })
  ] }), children: (props) => /* @__PURE__ */ u3("div", { className: "ad-credential", children: [
    /* @__PURE__ */ u3(Input, { ...props, type: "password", autoComplete: "new-password", value, disabled, onChange: (event) => onChange(event.currentTarget.value) }),
    /* @__PURE__ */ u3(Button, { className: "compact", "aria-label": `\u4FDD\u5B58${name}`, disabled, onClick: () => onSave(kind), children: "\u4FDD\u5B58" }),
    /* @__PURE__ */ u3(Button, { className: "compact danger", "aria-label": `\u6E05\u9664${name}`, disabled, onClick: () => onClear(kind), children: "\u6E05\u9664" })
  ] }) });
}
function CredentialFields({ settings, credentials, disabled, onChange, onSave, onClear }) {
  return /* @__PURE__ */ u3(k, { children: [
    /* @__PURE__ */ u3(Credential, { name: "Hunter API \u5BC6\u94A5", kind: "hunter", value: credentials.hunter, isConfigured: settings.hunterApiKeyConfigured, disabled, onChange: (value) => onChange("hunter", value), onSave, onClear }),
    /* @__PURE__ */ u3(Credential, { name: "FOFA API \u5BC6\u94A5", kind: "fofa", value: credentials.fofa, isConfigured: settings.fofaApiKeyConfigured, disabled, onChange: (value) => onChange("fofa", value), onSave, onClear }),
    /* @__PURE__ */ u3(Credential, { name: "\u5929\u773C\u67E5 API \u5BC6\u94A5", kind: "tianyan", value: credentials.tianyan, isConfigured: settings.tianyanApiKeyConfigured, disabled, onChange: (value) => onChange("tianyan", value), onSave, onClear })
  ] });
}
function SettingsPage({ api, host, registerSerializer }) {
  const initialRef = A2();
  if (!initialRef.current) {
    const raw = readHostState(host);
    initialRef.current = { restored: restoreSettingsState(raw), hadRawState: raw !== void 0 };
  }
  const reader = useSettingsReader(api, initialRef.current.restored?.draftFields);
  const clearPersistedState = useSettingsRecycleSync({
    host,
    registerSerializer,
    settings: reader.settings,
    draft: reader.draft,
    pendingRestoredRef: reader.pendingRestoredRef,
    hadRawState: initialRef.current.hadRawState
  });
  const settingsSave = useSettingsSave({ api, draft: reader.draft, settingsReady: reader.isSettingsReady, setSettings: reader.setSettings, setDraft: reader.setDraft, setError: reader.setError, setNotice: reader.setNotice, onSaved: clearPersistedState });
  const credentials = useCredentials({ api, refresh: async () => {
    await reader.load(false);
  }, settingsReady: reader.isSettingsReady, setError: reader.setError, setNotice: reader.setNotice });
  const saving = settingsSave.saving || credentials.saving;
  const settingsDisabled = saving || !reader.isSettingsReady;
  if (reader.loading && !reader.settings) return /* @__PURE__ */ u3("div", { className: "ad-app ad-settings", children: /* @__PURE__ */ u3("p", { className: "ad-muted", role: "status", children: "\u6B63\u5728\u8BFB\u53D6\u8D44\u4EA7\u53D1\u73B0\u8BBE\u7F6E\u2026" }) });
  if (reader.error && !reader.settings) return /* @__PURE__ */ u3("div", { className: "ad-app ad-settings", children: /* @__PURE__ */ u3("div", { className: "ad-error", role: "alert", children: [
    /* @__PURE__ */ u3("p", { children: reader.error }),
    /* @__PURE__ */ u3(Button, { size: "sm", disabled: reader.loading, onClick: () => void reader.load(), children: "\u91CD\u65B0\u8BFB\u53D6" })
  ] }) });
  if (!reader.settings || !reader.draft) throw new Error("\u8D44\u4EA7\u53D1\u73B0\u8BBE\u7F6E\u72B6\u6001\u4E0D\u5B8C\u6574");
  return /* @__PURE__ */ u3("main", { className: "ad-app ad-settings", children: [
    /* @__PURE__ */ u3("h1", { className: "ad-title", children: "\u8D44\u4EA7\u53D1\u73B0" }),
    /* @__PURE__ */ u3("div", { className: "ad-settings-groups", children: [
      /* @__PURE__ */ u3("section", { className: "ad-group", "aria-labelledby": "ad-settings-source", children: [
        /* @__PURE__ */ u3("h2", { id: "ad-settings-source", children: "\u6570\u636E\u6E90" }),
        /* @__PURE__ */ u3(SettingsFields, { draft: reader.draft, disabled: settingsDisabled, onUpdate: reader.update }),
        /* @__PURE__ */ u3("dl", { className: "ad-resolved", children: [
          /* @__PURE__ */ u3("dt", { children: "Hunter Skill" }),
          /* @__PURE__ */ u3("dd", { children: reader.settings.resolvedHunterSkillPath || "\u2014" }),
          /* @__PURE__ */ u3("dt", { children: "FOFA Skill" }),
          /* @__PURE__ */ u3("dd", { children: reader.settings.resolvedFofaSkillPath || "\u2014" })
        ] }),
        /* @__PURE__ */ u3("div", { className: "ad-form-actions", children: [
          /* @__PURE__ */ u3(Button, { className: "primary", loading: settingsSave.saving, disabled: saving || !reader.isSettingsReady, onClick: () => void settingsSave.save(), children: "\u4FDD\u5B58\u8BBE\u7F6E" }),
          /* @__PURE__ */ u3(Button, { disabled: saving || reader.loading, onClick: () => void reader.load(), children: "\u91CD\u65B0\u8BFB\u53D6\u8BBE\u7F6E" })
        ] })
      ] }),
      /* @__PURE__ */ u3("section", { className: "ad-group", "aria-labelledby": "ad-settings-keys", children: [
        /* @__PURE__ */ u3("h2", { id: "ad-settings-keys", children: "API \u5BC6\u94A5" }),
        /* @__PURE__ */ u3(CredentialFields, { settings: reader.settings, credentials: credentials.credentials, disabled: settingsDisabled, onChange: credentials.setCredential, onSave: (kind) => void credentials.save(kind), onClear: credentials.setClearKind })
      ] }),
      reader.error ? /* @__PURE__ */ u3("p", { className: "ad-field-error", role: "alert", children: reader.error }) : null,
      reader.notice ? /* @__PURE__ */ u3("p", { className: "ad-toast", role: "status", children: reader.notice }) : null
    ] }),
    credentials.clearKind ? /* @__PURE__ */ u3(ConfirmModal, { title: "\u6E05\u9664 API \u5BC6\u94A5", detail: "\u6E05\u9664\u540E\u65B0\u7684\u6536\u96C6\u4EFB\u52A1\u5C06\u4E0D\u80FD\u4F7F\u7528\u8BE5\u5BC6\u94A5\u3002", confirmLabel: "\u6E05\u9664", danger: true, busy: saving, onClose: () => credentials.setClearKind(void 0), onConfirm: () => void credentials.clear() }) : null
  ] });
}

// frontend-src/styles.ts
var LIGHT = "--xui-canvas:var(--xsec-window-background,#f7f7f8);--xui-surface:var(--xsec-content-surface,#fff);--xui-subtle:var(--xsec-bg-subtle,#f0f0f2);--xui-hover:var(--xsec-bg-hover,#eaeaed);--xui-text:var(--xsec-text-primary,#18181b);--xui-muted:var(--xsec-text-secondary,#62626b);--xui-border:var(--xsec-border-default,#dcdce1);--xui-danger:var(--xsec-status-error,#b42318);--xui-success:var(--xsec-status-success,#187344);--xui-warning:var(--xsec-status-warning,#8a5700)";
var DARK = "--xui-canvas:var(--xsec-window-background,#111113);--xui-surface:var(--xsec-content-surface,#19191c);--xui-subtle:var(--xsec-bg-subtle,#232327);--xui-hover:var(--xsec-bg-hover,#2d2d33);--xui-text:var(--xsec-text-primary,#f4f4f5);--xui-muted:var(--xsec-text-secondary,#a1a1aa);--xui-border:var(--xsec-border-default,#35353c);--xui-danger:var(--xsec-status-error,#ff938a);--xui-success:var(--xsec-status-success,#7ad6a0);--xui-warning:var(--xsec-status-warning,#e9bd70)";
var styles = `
[data-xui-theme=light] { ${LIGHT}; }
[data-xui-theme=dark] { ${DARK}; }
[data-xui] {
  --xui-primary:var(--xsec-text-accent,#0169cc);
  --xui-on-primary:var(--xsec-on-primary,#fff);
  --xui-font-size:calc(14px * var(--xui-font-scale,1));
  --xui-control-height:40px;
  --xui-duration-fast:var(--xsec-motion-state,120ms);
  --xui-radius-control:var(--xsec-radius-md,8px);
  --xui-radius-panel:var(--xsec-radius-lg,12px);
  --xui-focus:var(--ad-accent);
  --ad-accent:var(--xsec-accent,#015fb8);
  --ad-accent-soft:var(--xui-hover);
  --ad-ring:var(--ad-accent);
  --ad-fill:var(--xui-subtle);
  --ad-fill-hover:var(--xui-hover);
  --ad-fill-pressed:var(--xui-border);
  --ad-hairline:var(--xui-border);
  --ad-mono:ui-monospace,"SF Mono","Cascadia Mono",Consolas,"Liberation Mono",monospace;
  color:var(--xui-text);
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif;
  font-size:var(--xui-font-size);
  line-height:1.45;
  -webkit-font-smoothing:antialiased;
}
[data-xui-density=compact] { --xui-control-height:32px; }
[data-xui-motion=reduced] { --xui-duration-fast:0ms; }
@media (pointer:coarse) { [data-xui] { --xui-control-height:44px; } }
:root { --ad-page:var(--xsec-content-surface,#fff); }
@media (prefers-color-scheme: dark) { :root { --ad-page:var(--xsec-content-surface,#19191c); } }
* { box-sizing:border-box; }
body { margin:0; background:var(--ad-page); }
button, input, select, textarea { font:inherit; }
[hidden] { display:none !important; }
.ad-sr-only { position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0; }
.ad-icon { flex:none; }

.xui-button { display:inline-flex; align-items:center; justify-content:center; gap:6px; min-height:var(--xui-control-height); padding:0 14px; border:1px solid transparent; border-radius:var(--xui-radius-control); font-size:var(--xui-font-size); font-weight:500; line-height:1.2; white-space:nowrap; cursor:pointer; transition:background-color var(--xui-duration-fast),color var(--xui-duration-fast),box-shadow var(--xui-duration-fast); }
.xui-button:disabled { cursor:not-allowed; opacity:.5; }
.xui-button[data-size=sm] { min-height:26px; padding:0 8px; font-size:calc(12px * var(--xui-font-scale,1)); }
.xui-button[data-size=icon] { width:32px; min-height:32px; padding:0; }
.xui-button[data-variant=outline], .xui-button[data-variant=secondary] { background:var(--ad-fill); color:var(--xui-text); }
.xui-button[data-variant=outline]:not(:disabled):hover, .xui-button[data-variant=secondary]:not(:disabled):hover { background:var(--ad-fill-hover); }
.xui-button[data-variant=outline]:not(:disabled):active, .xui-button[data-variant=secondary]:not(:disabled):active { background:var(--ad-fill-pressed); }
.xui-button[data-variant=ghost] { background:transparent; color:var(--xui-text); }
.xui-button[data-variant=ghost]:not(:disabled):hover { background:var(--ad-fill); }
.xui-button[data-variant=primary] { background:var(--xui-primary); color:var(--xui-on-primary); }
.xui-button[data-variant=danger] { background:var(--ad-fill); color:var(--xui-danger); }
.xui-button[data-variant=danger]:not(:disabled):hover { background:var(--ad-fill-hover); }
.xui-dialog-footer .xui-button[data-variant=danger] { background:var(--xui-danger); color:var(--xui-surface); }
.xui-dialog-footer .xui-button[data-variant=danger]:not(:disabled):hover { background:var(--xui-danger); }
.xui-button:focus-visible, .xui-tab:focus-visible, .xui-checkbox:focus-visible { outline:2px solid var(--ad-accent); outline-offset:1px; }
.xui-spinner { flex:none; width:14px; height:14px; border:2px solid currentColor; border-right-color:transparent; border-radius:50%; animation:xui-spin .8s linear infinite; }
@keyframes xui-spin { to { transform:rotate(360deg); } }
[data-xui-motion=reduced] .xui-spinner { animation-duration:2.4s; }

.xui-field { display:grid; gap:6px; min-width:0; }
.xui-label { display:flex; align-items:center; gap:8px; min-width:0; font-weight:500; }
.xui-field-hint { color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); }
.xui-field-error { color:var(--xui-danger); font-size:calc(12px * var(--xui-font-scale,1)); }
.xui-input, .xui-textarea, .xui-select-trigger { box-sizing:border-box; width:100%; min-width:0; min-height:var(--xui-control-height); padding:0 10px; border:1px solid transparent; border-radius:var(--xui-radius-control); background:var(--ad-fill); color:var(--xui-text); font-size:var(--xui-font-size); line-height:1.3; transition:background-color var(--xui-duration-fast),border-color var(--xui-duration-fast),box-shadow var(--xui-duration-fast); }
.xui-textarea { padding:8px 10px; }
.xui-input::placeholder, .xui-textarea::placeholder { color:var(--xui-muted); opacity:.8; }
.xui-input:not(:disabled):hover, .xui-textarea:not(:disabled):hover, .xui-select-trigger:not(:disabled):hover { background:var(--ad-fill-hover); }
.xui-input:focus, .xui-textarea:focus, .xui-select-trigger:focus { outline:0; border-color:var(--ad-accent); background:var(--xui-surface); box-shadow:0 0 0 3px var(--ad-ring); }
.xui-input:disabled, .xui-textarea:disabled, .xui-select-trigger:disabled { cursor:not-allowed; opacity:.5; }
.xui-input[aria-invalid=true], .xui-textarea[aria-invalid=true] { border-color:var(--xui-danger); }
.xui-choice { display:inline-flex; align-items:flex-start; gap:8px; min-width:0; cursor:pointer; }
.xui-checkbox { appearance:none; flex:none; display:grid; place-content:center; width:16px; height:16px; margin:2px 0 0; border:1.5px solid var(--xui-muted); border-radius:4px; background:transparent; }
.xui-checkbox:checked { border-color:var(--xui-primary); background:var(--xui-primary); }
.xui-checkbox:checked::after { width:8px; height:4px; border-left:2px solid var(--xui-on-primary); border-bottom:2px solid var(--xui-on-primary); transform:translateY(-1px) rotate(-45deg); content:""; }
.xui-checkbox:disabled { opacity:.5; }
.xui-dialog-backdrop { position:fixed; inset:0; z-index:50; display:grid; place-items:center; padding:16px; background:rgba(0,0,0,.42); }
.xui-dialog { display:grid; grid-template-rows:auto minmax(0,1fr) auto; width:min(480px,calc(100vw - 32px)); max-height:calc(100vh - 32px); overflow:hidden; border:1px solid var(--ad-hairline); border-radius:var(--xui-radius-panel); background:var(--xui-surface); color:var(--xui-text); box-shadow:0 16px 48px rgba(0,0,0,.28); }
.xui-dialog-header { display:flex; align-items:center; justify-content:space-between; gap:12px; min-width:0; padding:14px 14px 0 22px; }
.xui-dialog-title { min-width:0; margin:0; overflow-wrap:anywhere; font-size:calc(16px * var(--xui-font-scale,1)); font-weight:600; line-height:1.4; }
.xui-dialog-content { min-width:0; min-height:0; overflow:auto; padding:14px 22px 18px; }
.xui-dialog-footer { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:8px; padding:12px 22px; border-top:1px solid var(--ad-hairline); }
.xui-tabs { display:grid; gap:16px; min-width:0; }
.xui-tabs-list { display:flex; gap:24px; min-width:0; overflow-x:auto; border-bottom:1px solid var(--ad-hairline); }
.xui-tab { position:relative; display:inline-flex; align-items:center; min-height:36px; padding:0 0 10px; border:0; background:transparent; color:var(--xui-muted); font-size:var(--xui-font-size); font-weight:500; white-space:nowrap; cursor:pointer; }
.xui-tab:not([data-active]):hover { color:var(--xui-text); }
.xui-tab[data-active] { color:var(--xui-text); font-weight:600; }
.xui-tab-indicator { position:absolute; right:0; bottom:-1px; left:0; height:2px; border-radius:2px; background:var(--ad-accent); }
.xui-tab-panel { min-width:0; }
.xui-badge { display:inline-flex; align-items:center; gap:4px; max-width:100%; padding:1px 8px; border-radius:999px; background:var(--ad-fill); color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); font-weight:600; line-height:18px; white-space:nowrap; }
.xui-badge[data-tone=success] { color:var(--xui-success); }
.xui-badge[data-tone=danger] { color:var(--xui-danger); }
.xui-badge[data-tone=warning] { color:var(--xui-warning); }
.xui-table-scroll { max-width:100%; overflow-x:auto; border:1px solid var(--ad-hairline); border-radius:var(--xui-radius-panel); background:var(--xui-surface); }
.xui-table { width:100%; border-collapse:separate; border-spacing:0; font-size:var(--xui-font-size); }
.xui-table-cell { padding:8px 12px; border-bottom:1px solid var(--ad-hairline); text-align:left; vertical-align:middle; white-space:nowrap; }
.xui-table-head .xui-table-cell { color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); font-weight:600; }
.xui-table tbody .xui-table-row:last-child .xui-table-cell { border-bottom:0; }
.xui-table tbody .xui-table-row:hover { background:var(--ad-fill); }
.xui-table-row[data-selected=true], .xui-table tbody .xui-table-row[data-selected=true]:hover { background:var(--ad-accent-soft); }
.xui-ellipsis { display:block; max-width:280px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.xui-table td.ellipsis { font-family:var(--ad-mono); font-size:calc(13px * var(--xui-font-scale,1)); }
.xui-table td.ellipsis strong { font-weight:500; }
.xui-empty { display:grid; justify-items:center; gap:10px; padding:40px 24px; color:var(--xui-muted); text-align:center; }
.xui-empty strong { color:var(--xui-text); font-weight:500; }
.xui-empty p { margin:0; }
.xui-error { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; margin:12px 0; padding:12px 14px; border:1px solid var(--xui-danger); border-radius:var(--xui-radius-control); background:var(--ad-fill); color:var(--xui-text); }
.xui-error strong { color:var(--xui-danger); }
.xui-error p { margin:4px 0 0; overflow-wrap:anywhere; }

.ad-app { min-height:100vh; padding:16px 20px 24px; color:var(--xui-text); background:var(--xui-surface); }
.ad-header, .ad-toolbar, .ad-console-header, .ad-section-title, .ad-actions, .ad-filter-row, .ad-form-actions { display:flex; align-items:center; gap:8px; }
.ad-header { justify-content:space-between; gap:16px; margin-bottom:8px; }
.ad-header-copy { display:flex; align-items:baseline; flex-wrap:wrap; gap:4px 16px; min-width:0; }
.ad-title { margin:0; font-size:calc(18px * var(--xui-font-scale,1)); font-weight:600; line-height:32px; letter-spacing:-.01em; }
.ad-kpis { display:flex; flex-wrap:wrap; gap:4px 14px; color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); }
.ad-kpis strong { margin-left:2px; color:var(--xui-text); font-weight:600; font-variant-numeric:tabular-nums; }
.ad-kpis .live strong { color:var(--ad-accent); }
.ad-kpis .failed strong { color:var(--xui-danger); }
.ad-description, .ad-muted { color:var(--xui-muted); }
.ad-description { margin:2px 0 0; font-size:calc(12px * var(--xui-font-scale,1)); }
.ad-toast { margin:0 0 8px; padding:6px 10px; border-radius:var(--xui-radius-control); background:var(--ad-fill); color:var(--xui-success); font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-form-note { margin:0 0 12px; font-size:calc(12px * var(--xui-font-scale,1)); }
.ad-runs, .ad-assets { margin-top:0; min-width:0; }
.ad-toolbar, .ad-filter-row { flex-wrap:wrap; margin-bottom:12px; }
.ad-toolbar { justify-content:space-between; }
.xui-input.ad-search { width:300px; max-width:100%; }
.ad-status-tabs { display:inline-flex; flex:none; flex-wrap:wrap; max-width:100%; gap:2px; padding:2px; border-radius:var(--xui-radius-control); background:var(--ad-fill); }
.xui-button.ad-status-tab { gap:6px; min-height:28px; height:28px; padding:0 10px; border-radius:calc(var(--xui-radius-control) - 2px); background:transparent; color:var(--xui-muted); font-size:calc(13px * var(--xui-font-scale,1)); }
.xui-button.ad-status-tab:not(:disabled):hover { background:transparent; color:var(--xui-text); }
.xui-button.ad-status-tab strong { font-weight:400; font-variant-numeric:tabular-nums; opacity:.75; }
.xui-button.ad-status-tab.active, .xui-button.ad-status-tab.active:not(:disabled):hover { background:var(--xui-surface); color:var(--xui-text); box-shadow:0 0 0 1px var(--ad-hairline),0 1px 2px rgba(0,0,0,.08); }
.ad-master-detail { display:grid; grid-template-columns:minmax(260px,30%) minmax(0,1fr); min-height:560px; border:1px solid var(--ad-hairline); border-radius:var(--xui-radius-panel); overflow:hidden; background:var(--xui-surface); }
.ad-run-list { min-width:0; min-height:0; padding:6px; border-right:1px solid var(--ad-hairline); overflow:auto; }
.ad-run-list [role=listbox] { display:grid; gap:2px; grid-template-columns:minmax(0,1fr); }
.xui-button.ad-run-card { display:block; width:100%; min-width:0; height:auto; padding:10px 12px; border:0; border-radius:var(--xui-radius-control); color:var(--xui-text); background:transparent; font-weight:400; text-align:left; white-space:normal; }
.xui-button.ad-run-card:not(:disabled):hover { background:var(--ad-fill); }
.xui-button.ad-run-card.active, .xui-button.ad-run-card.active:not(:disabled):hover { background:var(--ad-accent-soft); }
.xui-button.ad-run-card:focus-visible { outline-offset:-2px; }
.ad-run-card-title, .ad-metadata { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; min-width:0; }
.ad-run-card-title strong { min-width:0; overflow:hidden; font-weight:600; text-overflow:ellipsis; white-space:nowrap; }
.ad-run-card p { margin:4px 0; overflow:hidden; color:var(--xui-muted); text-overflow:ellipsis; white-space:nowrap; font:calc(12px * var(--xui-font-scale,1))/1.5 var(--ad-mono); }
.ad-run-outcome { display:block; margin:0 0 4px; overflow:hidden; color:var(--xui-danger); text-overflow:ellipsis; white-space:nowrap; font-size:calc(12px * var(--xui-font-scale,1)); }
.ad-metadata { color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); font-variant-numeric:tabular-nums; }
.ad-console { min-width:0; overflow:auto; }
.ad-console-header { flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:16px; padding:14px 16px 12px; border-bottom:1px solid var(--ad-hairline); }
.ad-console-header h2 { min-width:0; margin:0; overflow:hidden; font-size:calc(15px * var(--xui-font-scale,1)); font-weight:600; line-height:24px; text-overflow:ellipsis; white-space:nowrap; }
.ad-console-header > div { min-width:0; }
.ad-console-header .ad-run-card-title { justify-content:flex-start; }
.ad-console-header .ad-actions { flex:none; flex-wrap:wrap; }
.ad-console-body { display:grid; grid-template-columns:minmax(0,1fr); gap:16px; padding:16px; }
.ad-flow { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:0; padding:2px 0; }
.ad-flow-card { position:relative; min-width:0; padding-right:12px; --ad-stage:var(--xui-muted); }
.ad-flow-card::after { content:""; position:absolute; top:10px; left:28px; right:8px; height:2px; border-radius:2px; background:var(--ad-hairline); }
.ad-flow-card:last-child::after { display:none; }
.ad-flow-card.done::after { background:var(--xui-success); }
.ad-stage-mark { display:grid; place-items:center; width:22px; height:22px; margin-bottom:8px; border-radius:50%; background:var(--ad-fill); color:var(--xui-muted); }
.ad-flow-card.pending .ad-stage-mark { background:transparent; box-shadow:inset 0 0 0 1.5px var(--xui-muted); }
.ad-flow-card.done .ad-stage-mark { background:var(--xui-success); color:var(--xui-surface); }
.ad-flow-card.failed .ad-stage-mark { background:var(--xui-danger); color:var(--xui-surface); }
.ad-flow-card.active .ad-stage-mark { background:var(--ad-accent-soft); box-shadow:inset 0 0 0 1.5px var(--ad-accent); }
.ad-flow-card.active .ad-stage-mark::before { content:""; width:8px; height:8px; border-radius:50%; background:var(--ad-accent); animation:ad-pulse 1.6s ease-in-out infinite; }
.ad-flow-card.active .ad-stage-mark svg { display:none; }
.ad-flow-card strong, .ad-flow-card small { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ad-flow-card strong { font-weight:600; font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-flow-card.pending strong, .ad-flow-card.skipped strong { color:var(--xui-muted); font-weight:500; }
.ad-flow-card.failed strong { color:var(--xui-danger); }
.ad-flow-card small { margin-top:2px; color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); font-variant-numeric:tabular-nums; }
.ad-section { min-width:0; border:1px solid var(--ad-hairline); border-radius:var(--xui-radius-panel); background:var(--xui-surface); }
.ad-section-title { flex-wrap:wrap; justify-content:space-between; min-height:40px; padding:4px 8px 0 14px; font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-section-title strong { font-weight:600; }
.ad-section-title > span { display:flex; align-items:center; padding-right:6px; }
.ad-section-body { min-width:0; padding:6px 14px 14px; }
.ad-split { display:grid; grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr); gap:16px; }
.ad-code { max-height:260px; margin:0; overflow:auto; padding:10px 12px; border-radius:var(--xui-radius-control); color:var(--xui-text); background:var(--ad-fill); font:calc(12px * var(--xui-font-scale,1))/1.6 var(--ad-mono); white-space:pre-wrap; word-break:break-word; }
.ad-live { display:inline-flex; align-items:center; gap:6px; color:var(--ad-accent); font-size:calc(12px * var(--xui-font-scale,1)); font-weight:500; }
.ad-live::before { content:""; width:6px; height:6px; border-radius:50%; background:currentColor; animation:ad-pulse 1.6s ease-in-out infinite; }
.ad-process { display:grid; gap:10px; max-height:360px; overflow:auto; }
.ad-process-wrap { display:grid; gap:8px; min-width:0; }
.ad-process-live { margin:0; }
.ad-new-records { justify-self:end; }
.ad-message { min-width:0; padding:0 0 0 12px; border-left:2px solid var(--ad-hairline); }
.ad-message pre { margin:0; overflow:auto; color:var(--xui-text); font:inherit; line-height:1.6; white-space:pre-wrap; word-break:break-word; }
.ad-message pre + pre { margin-top:4px; }
.ad-message pre.ad-thought { color:var(--xui-muted); font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-tool { min-width:0; border-radius:var(--xui-radius-control); background:var(--ad-fill); }
.ad-tool summary { display:flex; align-items:center; gap:8px; min-height:32px; padding:0 10px; border-radius:var(--xui-radius-control); cursor:pointer; list-style:none; font-size:calc(12px * var(--xui-font-scale,1)); }
.ad-tool summary::-webkit-details-marker { display:none; }
.ad-tool summary::before { content:""; flex:none; width:6px; height:6px; margin:0 3px; border-right:1.5px solid var(--xui-muted); border-bottom:1.5px solid var(--xui-muted); transform:rotate(-45deg); transition:transform var(--xui-duration-fast); }
.ad-tool[open] summary::before { transform:rotate(45deg); }
.ad-tool summary:hover { background:var(--ad-fill); }
.ad-tool summary:focus-visible { outline:2px solid var(--ad-accent); outline-offset:-2px; }
.ad-tool-name { min-width:0; overflow:hidden; font-family:var(--ad-mono); text-overflow:ellipsis; white-space:nowrap; }
.ad-tool-status { flex:none; margin-left:auto; color:var(--xui-muted); }
.ad-tool .ad-code { max-height:180px; background:var(--xui-surface); }
.ad-tool-value { padding:0 10px 10px; }
.ad-tool-value > strong { display:block; margin-bottom:4px; color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); font-weight:500; }
.ad-inspector { display:grid; grid-template-columns:minmax(88px,max-content) minmax(0,1fr); gap:8px 16px; margin:0; font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-inspector dt { color:var(--xui-muted); }
.ad-inspector dd { min-width:0; margin:0; overflow-wrap:anywhere; font-variant-numeric:tabular-nums; user-select:text; -webkit-user-select:text; }
.ad-inspector dd.mono { font-family:var(--ad-mono); }
.ad-filter-row > .xui-select-trigger { width:168px; }
.ad-filter-row > .xui-input { width:240px; max-width:100%; }
.ad-pagination { display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:8px; margin-top:12px; color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); font-variant-numeric:tabular-nums; }
.ad-pagination > .xui-select-trigger { width:112px; }
.ad-error { display:grid; justify-items:center; gap:8px; padding:40px 24px; color:var(--xui-danger); text-align:center; }
.ad-notice { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:8px 12px; border:1px solid var(--xui-warning); border-radius:var(--xui-radius-control); color:var(--xui-text); background:var(--ad-fill); font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-notice .xui-button { margin:-2px -6px -2px 0; flex:none; }
.ad-assets > .ad-notice { margin-bottom:12px; }
.ad-textarea { min-height:132px; font-family:var(--ad-mono); font-size:calc(13px * var(--xui-font-scale,1)); resize:vertical; }
.ad-field-error { margin:8px 0 0; color:var(--xui-danger); font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-confirm-detail { margin:0; color:var(--xui-muted); line-height:1.6; }
.ad-shared-dialog { width:min(600px,calc(100vw - 32px)); }
.ad-shared-dialog .xui-field { margin-bottom:14px; }
.ad-shared-dialog .ad-notice { margin-top:12px; }
.ad-settings { max-width:720px; }
.ad-settings .ad-title { margin-bottom:12px; }
.ad-settings-groups { display:grid; grid-template-columns:minmax(0,1fr); gap:16px; }
.ad-group { display:grid; grid-template-columns:minmax(0,1fr); gap:14px; padding:16px; border:1px solid var(--ad-hairline); border-radius:var(--xui-radius-panel); background:var(--xui-surface); }
.ad-group h2 { margin:0; font-size:calc(14px * var(--xui-font-scale,1)); font-weight:600; }
.ad-credential { display:grid; grid-template-columns:minmax(0,1fr) auto auto; gap:8px; align-items:center; }
.ad-credential .xui-button { min-height:var(--xui-control-height); padding:0 12px; font-size:var(--xui-font-size); }
.ad-credential-label { display:inline-flex; align-items:center; gap:8px; }
.ad-resolved { display:grid; grid-template-columns:max-content minmax(0,1fr); gap:4px 12px; margin:0; color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); }
.ad-resolved dd { margin:0; overflow-wrap:anywhere; font-family:var(--ad-mono); }
@keyframes ad-pulse { 50% { opacity:.35; } }
[data-xui-motion=reduced] .ad-live::before, [data-xui-motion=reduced] .ad-flow-card.active .ad-stage-mark::before { animation:none; }
@media (prefers-reduced-motion: reduce) { .ad-live::before, .ad-flow-card.active .ad-stage-mark::before { animation:none; } }
@media (max-width: 900px) { .ad-master-detail, .ad-split { grid-template-columns:minmax(0,1fr); } .ad-master-detail { min-height:0; } .ad-run-list { max-height:300px; border-right:0; border-bottom:1px solid var(--ad-hairline); } }
@media (max-width: 620px) { .ad-app { padding:12px; } .ad-header, .ad-console-header { flex-wrap:wrap; } .ad-filter-row > .xui-select-trigger { flex:1 1 150px; min-width:0; width:auto; } .ad-filter-row > .xui-input { flex:1 1 220px; width:auto; } .ad-flow { grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px 0; } .ad-flow-card:nth-child(2n)::after { display:none; } .ad-credential { grid-template-columns:minmax(0,1fr); } .ad-actions { flex-wrap:wrap; } .ad-pagination { justify-content:flex-start; } }
/* \u53EA\u6709\u652F\u6301\u989C\u8272\u6DF7\u5408\u7684 WebView \u624D\u8BFB\u8FD9\u91CC\uFF1B\u4E0D\u652F\u6301\u65F6\u6574\u5757\u8DF3\u8FC7\uFF0C\u4E0A\u9762\u7684\u5B9E\u5FC3\u56DE\u9000\u5373\u4E3A\u663E\u793A\u503C\u3002 */
@supports (color: color-mix(in srgb, red 50%, blue)) {
  [data-xui] {
    --ad-accent-soft:color-mix(in srgb,var(--xui-primary) 12%,transparent);
    --ad-ring:color-mix(in srgb,var(--xui-primary) 26%,transparent);
    --ad-fill:color-mix(in srgb,var(--xui-text) 6%,transparent);
    --ad-fill-hover:color-mix(in srgb,var(--xui-text) 9%,transparent);
    --ad-fill-pressed:color-mix(in srgb,var(--xui-text) 13%,transparent);
    --ad-hairline:color-mix(in srgb,var(--xui-text) 10%,transparent);
  }
  .xui-button[data-variant=primary]:not(:disabled):hover { background:color-mix(in srgb,var(--xui-primary) 90%,#000); }
  .xui-button[data-variant=primary]:not(:disabled):active { background:color-mix(in srgb,var(--xui-primary) 80%,#000); }
  .xui-button[data-variant=danger]:not(:disabled):hover { background:color-mix(in srgb,var(--xui-danger) 12%,transparent); }
  .xui-dialog-footer .xui-button[data-variant=danger]:not(:disabled):hover { background:color-mix(in srgb,var(--xui-danger) 88%,var(--xui-text)); }
  .xui-checkbox { border:1.5px solid color-mix(in srgb,var(--xui-text) 30%,transparent); }
  .xui-badge[data-tone=success] { background:color-mix(in srgb,var(--xui-success) 12%,transparent); }
  .xui-badge[data-tone=danger] { background:color-mix(in srgb,var(--xui-danger) 12%,transparent); }
  .xui-badge[data-tone=warning] { background:color-mix(in srgb,var(--xui-warning) 14%,transparent); }
  .xui-error { border-color:color-mix(in srgb,var(--xui-danger) 30%,transparent); background:color-mix(in srgb,var(--xui-danger) 8%,transparent); }
  .ad-toast { background:color-mix(in srgb,var(--xui-success) 10%,transparent); }
  .ad-flow-card.done::after { background:color-mix(in srgb,var(--xui-success) 45%,transparent); }
  .ad-flow-card.pending .ad-stage-mark { box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--xui-text) 22%,transparent); }
  .ad-notice { border-color:color-mix(in srgb,var(--xui-warning) 32%,transparent); background:color-mix(in srgb,var(--xui-warning) 8%,transparent); }
}
`;

// frontend-src/index.tsx
function page(host, registerSerializer) {
  const api = createAssetDiscoveryApi(host);
  if (host.context?.kind === "settings-page") {
    return /* @__PURE__ */ u3(SettingsPage, { api, host, registerSerializer });
  }
  return /* @__PURE__ */ u3(AssetDiscoveryApp, { api, host, registerSerializer });
}
function pageKind(host) {
  return typeof host.context?.kind === "string" ? host.context.kind : "asset-discovery";
}
export function activate(host) {
  let element;
  let revision = 0;
  let currentSerializer;
  const registerSerializer = (serializer) => {
    currentSerializer = serializer;
    return () => {
      if (currentSerializer === serializer) currentSerializer = void 0;
    };
  };
  console.debug("asset-discovery.frontend.activate", { page: pageKind(host) });
  const renderPage = () => {
    if (!element) return;
    G(/* @__PURE__ */ u3(k, { children: [
      /* @__PURE__ */ u3("style", { children: styles }),
      /* @__PURE__ */ u3(PluginTheme, { host, children: /* @__PURE__ */ u3("div", { children: page(host, registerSerializer) }, revision) })
    ] }), element);
  };
  return {
    mount(target) {
      if (element) G(null, element);
      element = target;
      console.info("asset-discovery.frontend.mount", { page: pageKind(host) });
      renderPage();
    },
    update() {
      revision += 1;
      console.debug("asset-discovery.frontend.update", { page: pageKind(host), revision });
      renderPage();
    },
    serializeState() {
      return currentSerializer ? currentSerializer() : void 0;
    },
    dispose() {
      console.debug("asset-discovery.frontend.dispose", { page: pageKind(host) });
      currentSerializer = void 0;
      if (element) G(null, element);
      element = void 0;
    }
  };
}
