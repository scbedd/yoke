#!/usr/bin/env bash
# Source this file in your .bashrc/.zshrc:
#   source /path/to/yoke/shell/yoke.sh
#
# This wrapper lets `yoke workspace resume` change your shell's cwd.

yoke() {
  local output
  output="$(command yoke "$@")"
  local exit_code=$?

  if [ $exit_code -ne 0 ]; then
    echo "$output" >&2
    return $exit_code
  fi

  case "$output" in
    cd\ *)
      eval "$output"
      ;;
    *)
      [ -n "$output" ] && echo "$output"
      ;;
  esac
}
