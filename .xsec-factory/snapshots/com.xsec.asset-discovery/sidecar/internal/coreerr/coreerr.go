// Package coreerr 是 Rust xsec_core::CoreError 在 Go 里的对应：错误码加固定文字，Error() 与 Rust 的 Display 逐字一致。
//
// 运行时把处理函数返回的任何 error 统一映射成 COMMAND_FAILED 并带上 Error() 的文字（见 ops 包），所以业务层要保证
// 文字同 Rust："code: message"（Structured）、"message"（Other），以及 io 错误的 "<原因> (os error N)"。
package coreerr

import (
	"errors"
	"fmt"
	"io/fs"
	"syscall"
)

// Code 与 xsec-core 的 ErrorCode::as_str 一致。
type Code string

const (
	Authentication Code = "authentication_error"
	Authorization  Code = "authorization_error"
	Validation     Code = "validation_error"
	ScopeViolation Code = "scope_violation"
	Conflict       Code = "conflict"
	NotFound       Code = "not_found"
	RateLimited    Code = "rate_limited"
	Dependency     Code = "dependency_unavailable"
	Internal       Code = "internal_error"
)

// Error 对应 CoreError::Structured。
type Error struct {
	Code    Code
	Message string
}

func (e *Error) Error() string { return string(e.Code) + ": " + e.Message }

func newf(code Code, msg string) error { return &Error{Code: code, Message: msg} }

// ValidationError 是 CoreError::validation。
func ValidationError(msg string) error { return newf(Validation, msg) }

// NotFoundError 是 CoreError::not_found。
func NotFoundError(msg string) error { return newf(NotFound, msg) }

// InternalError 是 CoreError::internal。
func InternalError(msg string) error { return newf(Internal, msg) }

// CodeOf 取 err 里的错误码；不是 *Error 时 ok 为 false（Rust 里 Io/Json/Other 的码是 internal_error，调用方自己决定）。
func CodeOf(err error) (code Code, ok bool) {
	var e *Error
	if errors.As(err, &e) {
		return e.Code, true
	}
	return "", false
}

// IO 把 Go 的文件系统错误转成 Rust io::Error 的 Display："<系统说明> (os error N)"。
// 不是系统调用错误（没有 errno）时只给原文。
func IO(err error) error {
	if err == nil {
		return nil
	}
	var errno syscall.Errno
	if errors.As(err, &errno) {
		return fmt.Errorf("%s (os error %d)", osText(errno), int(errno))
	}
	switch {
	case errors.Is(err, fs.ErrNotExist):
		return fmt.Errorf("No such file or directory (os error 2)")
	case errors.Is(err, fs.ErrPermission):
		return fmt.Errorf("Permission denied (os error 13)")
	case errors.Is(err, fs.ErrExist):
		return fmt.Errorf("File exists (os error 17)")
	}
	return err
}

// osText 是 glibc 的 strerror 文字（Rust 在 Linux 上用它）；表里没有的退回 Go 的说明并把首字母大写。
func osText(e syscall.Errno) string {
	if s, ok := glibc[e]; ok {
		return s
	}
	s := e.Error()
	if s == "" {
		return "Unknown error"
	}
	if c := s[0]; c >= 'a' && c <= 'z' {
		s = string(c-'a'+'A') + s[1:]
	}
	return s
}

var glibc = map[syscall.Errno]string{
	syscall.EPERM:     "Operation not permitted",
	syscall.ENOENT:    "No such file or directory",
	syscall.EIO:       "Input/output error",
	syscall.EACCES:    "Permission denied",
	syscall.EEXIST:    "File exists",
	syscall.ENOTDIR:   "Not a directory",
	syscall.EISDIR:    "Is a directory",
	syscall.EINVAL:    "Invalid argument",
	syscall.ENOSPC:    "No space left on device",
	syscall.ENOTEMPTY: "Directory not empty",
}
