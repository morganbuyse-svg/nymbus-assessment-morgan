#!/usr/bin/perl
# Reads the text in the USER_PROMPT environment variable and prints it with
# anything that looks like a secret replaced by [REDACTED: secret].
# Best effort and pattern based. It errs toward redacting too much.
# Everything else is printed exactly as it was written.
use strict;
use warnings;

my $text = $ENV{USER_PROMPT};
defined $text or exit 1;

my $R = '[REDACTED: secret]';

# Private key blocks (whole block, or from BEGIN to the end if it is cut off)
$text =~ s/-----BEGIN [A-Z ]*PRIVATE KEY-----.*?-----END [A-Z ]*PRIVATE KEY-----/$R/gs;
$text =~ s/-----BEGIN [A-Z ]*PRIVATE KEY-----.*\z/$R/s;

# Well-known token shapes
$text =~ s/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/$R/g;                         # AWS access key id
$text =~ s/\bgh[pousr]_[A-Za-z0-9]{20,}/$R/g;                          # GitHub tokens
$text =~ s/\bgithub_pat_[A-Za-z0-9_]{20,}/$R/g;                        # GitHub fine-grained
$text =~ s/\bsk-[A-Za-z0-9_-]{16,}/$R/g;                               # sk- style API keys
$text =~ s/\bxox[abprs]-[A-Za-z0-9-]{10,}/$R/g;                        # Slack
$text =~ s/\bAIza[0-9A-Za-z_-]{30,}/$R/g;                              # Google API key
$text =~ s/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/$R/g;  # JWT
$text =~ s/\b(?:access|public|link|processor)-(?:sandbox|development|production)-[A-Za-z0-9-]{8,}/$R/gi;  # Plaid tokens

# Authorization headers
$text =~ s/\b(Bearer\s+)[A-Za-z0-9._~+\/=-]{16,}/$1$R/gi;

# Credentials inside URLs: the part between the colon and the at sign
$text =~ s{(://[^/\s:@]+:)[^/\s@]{3,}(@)}{$1$R$2}g;

# name = value or name: value, where the name says it is a secret
$text =~ s/(\b[A-Za-z0-9_.-]*(?:password|passwd|pwd|secret|token|api[_-]?key|apikey|access[_-]?key|private[_-]?key)["']?\s*[:=]\s*)("[^"\n]{6,}"|'[^'\n]{6,}'|[^\s"',;]{6,})/$1$R/gi;

binmode(STDOUT);
print $text;
