#!/usr/bin/perl
# Reads the Prompt Submit hook payload that Kiro IDE 1.x writes to STDIN as JSON
# ({"hook_event_name":..., "session_id":..., "prompt":...}) and prints:
#   line 1: session id (or empty)
#   rest:   the prompt text, exactly
# Exit codes: 0 read ok, 3 no payload (empty stdin or timed out), 4 unreadable payload.
# Never prints anything but the fields above, and never writes to disk.
use strict;
use warnings;
use JSON::PP;

my $limit = $ENV{AI_LOG_STDIN_TIMEOUT} // 20;
my $raw = '';
eval {
  local $SIG{ALRM} = sub { die "timeout\n" };
  alarm $limit;
  local $/;
  binmode(STDIN);
  $raw = <STDIN> // '';
  alarm 0;
  1;
} or exit 3;

exit 3 if $raw !~ /\S/;

my $data = eval { JSON::PP->new->utf8->decode($raw) };
exit 4 unless ref $data eq 'HASH';

my $prompt = $data->{prompt};
$prompt = $data->{user_prompt} unless defined $prompt;
exit 3 unless defined $prompt && !ref $prompt;

my $session = $data->{session_id} // $data->{sessionId} // '';
$session = '' if ref $session;

binmode(STDOUT, ':utf8');
print "$session\n$prompt";
exit 0;
