---
title: "PHP2Shell: The 20-Year-Old Bug That Frontier AI Made Exploitable"
date: 2026-11-21
summary: "Two unauthenticated RCEs in core PHP, CVSS 9.2, present since PHP 5.4.0 and fixed October 21, 2026. Calif found them with GPT-5.6 Sol under OpenAI's Patch the Planet; Wiz confirmed and weaponized them with Gemini 4 Argon. Exploitation started four days before the patch, ran through Check Point gateways with a TSGA backdoor and an ESXi wiper, and PHP shipped a second security release on November 19 with 18 more CVEs. A teardown of the bugs, the AI workflow, the broken disclosure, and what defenders should do."
type: "Threat Research"
platform: "PHP / Web"
tags:
  - php
  - php2shell
  - rce
  - memory-safety
  - ai
  - wordpress
  - threat-intel
  - incident-response
---

# Executive Summary

On October 21, 2026, the PHP project shipped emergency patches for two critical, unauthenticated remote code execution vulnerabilities: CVE-2026-109618 and CVE-2026-109619. Both sit in core PHP, not in any application. Any PHP runtime serving web requests is affected, going back to PHP 5.4.0. Fixed releases: 8.5.12, 8.4.27, 8.3.36, 8.2.35.

PHP powers roughly 70% of websites. Researchers have estimated 1.3 to 1.9 million potentially vulnerable internet-exposed hosts. The two CVEs carry a CVSS 9.2.

The story has three parts that don't usually appear together. First, the bugs are old. The memory-limit RCE primitive dates to Stefan Esser's work in 2004, and PHP bug #78876 (2020) plus the OSTIF/Quarkslab audit (2024) had already pointed at the out-of-memory path without proving exploitability. Second, the finding was AI-assisted. Calif found the OOM-fatal trigger with GPT-5.6 Sol under OpenAI's Patch the Planet program; Wiz independently found and confirmed RCE with its Atlas agent, Gemini 4 Argon, and GPT-5.6 Sol. Third, the disclosure went sideways. CVE IDs leaked two days early, a distributor broke embargo six hours before the fix, and attackers were probing honeypots four days before the patch existed.

Then PHP shipped a scheduled security release on November 19 fixing 18 more CVEs, 7 of them critical. Some of those are variants the October fix didn't cover. The work is not done, and the AI-assisted pattern is now the norm.

# The Timeline

| Date (2026) | Event |
| --- | --- |
| 2004 | Stefan Esser documents the first PHP memory-limit RCE. Exploit never released publicly. |
| 2020 | jr@coredu.edu files PHP bug #78876: long multipart variables cause OOM and leftover temp files. |
| 2024 | OSTIF/Quarkslab audit rediscovers the OOM issue. Exploitation unproven, so the bug is not fixed. |
| Jul 30 | Calif joins OpenAI's Patch the Planet and starts auditing PHP. |
| Aug 1 | Calif finds the first OOM-fatal trigger and the first of three interruption points. |
| Aug 11 | Calif reports the unconditional RCE (same root cause as 2024) to PHP. |
| Aug 14-15 | RCE PoC shared; PHP confirms it works. |
| Aug 19-21 | Wiz confirms unauthenticated RCE against Drupal (Aug 20) and WordPress (Aug 21). |
| Aug 24 | Wiz reports its findings to the PHP security team. |
| Sep 21 | PHP acknowledges the reports and starts the coordinated fix. |
| Oct 17 | Amazon Threat Intelligence sees a PHP2Shell attempt against its MadPot honeypots. Four days before disclosure. |
| Oct 20, ~15:00 UTC | The two CVE IDs leak on forums and social media, with a wrong release time and a wrong CVSS 10.0. |
| Oct 21, 03:02 UTC | Cloudflare WAF protections go live. About nine hours ahead of disclosure. |
| Oct 21, 07:41 UTC | Chainguard breaks embargo and publishes images containing the fix. |
| Oct 21, 07:43 UTC | Cloudflare sees early attack traffic targeting its customers. |
| Oct 21, 14:00 UTC | PHP 8.5.12, 8.4.27, 8.3.36, 8.2.35 released. Public disclosure. |
| Oct 23 | A PoC circulating on GitHub and X prompts PHP to publish an informational advisory for CVE-2026-115560. |
| Oct 26 | CISA adds CVE-2026-109618 and CVE-2026-109619 to its KEV catalog. Exploitation confirmed. |
| Oct 30 - Nov 2 | Check Point gateways targeted in two waves. TSGA backdoor, ESXi wiper, initial access through PHP2Shell. |
| Nov 19 | PHP 8.6.0 and security releases for 8.2.36, 8.3.37, 8.4.28, 8.5.13. 18 CVEs, 7 critical. |

# The Bugs: Two CVEs, Four Primitives

Both CVEs share one root idea. PHP's request lifecycle assumes that if a request ends abnormally, PHP cleans up the state that request owned. When that assumption breaks, one request can poison the next request handled by the same worker.

CVE-2026-109618 (RCE via OOM corruption). PHP uses `longjmp()` to bail out of an out-of-memory condition. If an allocation fails while some request memory is only partially initialized, PHP leaves that memory in an invalid state and request shutdown later reads it. Calif's write-up walks the cleanest path through `_zend_hash_str_add_or_update_i`: PHP increments `nNumUsed` and `nNumOfElements` before it finishes initializing the new bucket. If the key allocation then fatals, `zend_array_destroy()` walks up to the incremented count and consumes stale bytes as a live bucket. The fix removes `longjmp()` for OOM and replaces it with a delayed soft OOM at a safe point.

Three multipart tricks get an attacker to that OOM inside their apparent limits: a chunked or lengthless multipart body that passes the `post_max_size` check, an RFC1867 part with `filename=""` that PHP does not count toward `max_file_uploads` while still building six `$_FILES` entries, and nested field names like `files[a][b][c]...` that multiply the hash-table work. Hundreds of those records can exhaust the default 128 MiB heap while the HTTP body stays under the default 8 MiB `post_max_size`.

SAPI matters. Apache mod_php runs request shutdown even when startup fails, so it destroys the malformed `$_POST` and `$_FILES`. PHP-FPM exits the worker on startup failure, so there is no second request to consume the bad state. Calif demonstrated this path as RCE against arbitrary PHP on mod_php and PHP 7.3+. FPM was confirmed through application-level paths instead.

Wiz's impact table places the upload-progress unserializer use-after-free and the remote process-memory disclosure under this CVE as well.

CVE-2026-109619 (RCE via stale global state). PHP workers retain global state that points into memory owned by one request. A fatal error, including OOM, can abandon the operation that was supposed to reset that state. The request heap is freed, the worker survives, and the global still points at freed memory. The next request on that worker can hit the stale pointer before normal initialization resets it. The primitives that live in this class are the fatal-error backtrace UAF and the OPcache type confusion:

- Fatal-error backtrace UAF. PHP keeps the last fatal error's backtrace in `EG(last_fatal_error_backtrace)`. An OOM can destroy the request heap without clearing that executor global. If the next request emits a diagnostic early enough, PHP follows the dangling pointer. Wiz used this for RCE against Drupal.
- OPcache type confusion. `zend_accel_script_persist()` advances a process-local map frontier and publishes the shared frontier only after persistence finishes. An allocation failure in between leaves a slot the shared state thinks is free. Another worker reuses it, and stale shared metadata resolves to a pointer of the wrong type. Wiz used this for RCE against WordPress.

The common pattern is worth memorizing, because it generalizes: publish or destroy state, do fallible work, then initialize, commit, or restore. A nonlocal fatal during the fallible work skips the commit or rollback, and the surviving consumer trusts state that was never fixed. Calif had an LLM turn that into a SKILL.md, and the skill is what pointed them at the session upload-progress variant.

# Why AI Changed The Math

The vulnerable code had been sitting in PHP for more than a decade. Turning it into a working exploit required chaining several bugs and adapting to each target's version, configuration, and memory layout. That adaptation loop is where the old barrier lived.

Wiz put it plainly: with frontier models and the right tooling, a single researcher completed in a week what used to take a world-class team months. Gemini 4 Argon contributed across discovery, exploit development, detection, and patch validation. The part that should worry defenders is not that AI found the bug. It is that frontier models let a researcher adapt an exploit to a new PHP version, a new config, or a new memory layout through iterative testing and debugging, in hours instead of months. Complexity may no longer be a moat.

Calif's note is the counterweight. They used no special harness and no privileged model access. They picked PHP because they knew its vulnerability history and held a theory about where the old primitive might still live. Their observation: LLMs tend to start from the newest, most prominent bugs and drift toward nearby older code. They do not reliably begin with an obscure twenty-year-old primitive unless you point them there. Knowing the target's history is still the differentiator.

# The Disclosure Came Apart

Two days before the originally scheduled release date, the two CVE IDs started circulating with a wrong release time and a CVSS 10.0. PHP moved the release from October 22 to October 21 at 14:00 UTC, published a pre-announcement at 19:30 UTC on October 20, and asked everyone to prepare. Calif then published a PoC video by mistake around 20:00 UTC. It was pulled, but copies spread, and it accelerated PoC development.

At 07:41 UTC on October 21, Chainguard published images containing the fix, more than six hours before the coordinated release. Any attacker could study the binary while everyone else was still waiting for packages. At 07:43 UTC Cloudflare saw early attacks against its customers. Cloudflare had deployed WAF protections since early October, and the blocking set went live about nine hours ahead of disclosure, using a new full transaction detection capability that looks at both the request and the origin response. That response-side signal is what keeps the rules from firing on legitimate multipart traffic.

The PHP Foundation's postmortem is candid. The 2024 audit found the first signs of the OOM problem, but the security team could not choose a fix. Every candidate broke compatibility, added new DoS surface, or forced changes on third-party extensions. Operating by consensus, the work stalled and restarted for months. They call it a structural failure and say the security team has started changing its processes, and that work continues, so that decisions can be made by majority and compromises are encouraged.

# Exploitation Did Not Wait

Amazon's MadPot honeypots saw an attempt on October 17, four days before disclosure. Cloudflare saw early attacks on October 21 at 07:43 UTC, more than six hours before the fix shipped. watchTowr reproduced the bugs and reported active exploitation attempts. CISA added both CVEs to KEV on October 26 and later warned that attackers were chaining PHP2Shell with the Fragnesia Linux kernel flaw to get root.

The Check Point campaign is the clearest end-to-end chain. Attackers used PHP2Shell through the Mobile Access portal on vulnerable gateways, then exploited a local privilege escalation, CVE-2026-123039, in the DynamicCLI IPC interface to go from the portal service account to root. From there they dropped PHP webshells (`zz*.tpl`, keyed with `zz2026`) into the portal's template directory, then a passive backdoor called TSGA (`/tmp/CPconfigdaemon`, renamed to `slot_CPconfigdaemon` in the boot persistence directory) plus its networking component TSProxy (`/lib/libcpfwcommon.so`). Both are Check Point-specific builds of PhiliKit, the family previously seen against Ivanti appliances and linked to UNC5221. They used the gogo scanner to find internal hosts, pivoted over SSH as `vpxuser` to a VMware ESXi host, staged a `destroy_v6` wiper in `/tmp/destory_v6`, and left `DREAM_ANNEXATION.txt` notes. The first wave on October 30 hit Israeli organizations and included destructive activity against some of them. The second wave on November 2 went global and was not. Attribution is unsettled. The tooling, infrastructure, and working hours point one way; the targeting, the note, and the destruction point another. Check Point's own read is that the evidence does not support a high-confidence call, and a false flag or smoke screen is still on the table.

Artifacts worth hunting for on exposed gateways: session files under `/opt/CPcvpn-R81.20/tmp/` containing the `upload_progress_pwn` marker, hundreds of Apache/PHP worker segfaults in the same window, `CPconfigdaemon` or `slot_CPconfigdaemon` processes and binaries, and unexplained gaps in the firewall logs.

# November: The Sequel

On November 19, PHP shipped 8.6.0 plus security releases 8.2.36, 8.3.37, 8.4.28, and 8.5.13. The update fixes 18 CVEs. Seven are critical at CVSS 9.2. Three of them are gaps the October fix did not close: CVE-2026-129481 and CVE-2026-129182 cover cases the October patch for CVE-2026-109619 missed, and CVE-2026-129474 became remotely reachable because of a change introduced in 8.5.12. The other four criticals are CVE-2026-129289 (FPM request smuggling), CVE-2026-126714 (the phpAfterShell session TOCTOU), CVE-2026-115560 (the session serializer mismatch), and CVE-2026-129496 (timezone cache UAF). Below critical: CVE-2026-129291 (FPM epoll LPE) and CVE-2026-128090 (PHAR signature bypass).

watchTowr expects attackers to go after three first.

- CVE-2026-129289, PHP-FPM request smuggling. This is the one to close first. Upwind rates it the most direct route to code execution: unauthenticated, single request, no memory corruption, no gadget chain, no race. It needs a front end that reuses FastCGI connections (nginx `fastcgi_keep_conn on`, Apache `mod_proxy_fcgi enablereuse=on`, HAProxy FastCGI applications that retain connections, LSAPI) and an application path that opens `php://input` without reading it to the end. If you cannot patch, disabling persistent backend connections is the mitigation.
- CVE-2026-126714, which Depthfirst codenamed phpAfterShell. A TOCTOU in session file writes. Interrupt a `pwrite()` or `ftruncate()` at the right point and PHP leaves a session file that mixes the tail of the old session with the prefix of the new one. Later `session_start()` deserializes it as if it were valid server state, which chains into RCE with a PHP-native gadget. It affects any app running file-based sessions on an affected PHP.
- CVE-2026-115560, the session serializer mismatch from the October 23 informational advisory. It needs `session.serialize_handler` set to `php_binary` or `php_serialize` and then switched to `php` at runtime with `ini_set()` before `session_start()`, with upload progress still enabled. Uncommon, but it is the one that reached fully patched 8.5.12.

PHP's own warning is the important context: the critical-rated issues "require either non-default configuration or uncommon setups." That is a different risk profile from PHP2Shell. watchTowr's Jake Knott said as much, and his point stands. He expects attackers to go after CVE-2026-115560, CVE-2026-126714, and CVE-2026-129289 first. He also said the best place to start is three questions: how PHP is run, whether sessions use upload progress, and what settings and error logging are in place. Those answers will quickly rule out many of the November set.

Ondrej Surý shipped packages for unsupported branches back to 5.6, and Aikido published hardened container images for 5.6 through 8.1. If you run an appliance or a container image that bundles PHP, it needs a rebuild or a vendor update. Patching your base image does nothing for the copy baked into the appliance.

# What Defenders Should Do

Patch and restart. The only complete remediation is the PHP security update on every runtime, followed by a restart of Apache, PHP-FPM, and any long-running PHP worker. Updating your application does not update the PHP underneath it. If you cannot patch immediately, the interim mitigations are partial by design.

- Set `memory_limit = -1` where applications cannot override it, via `php_admin_value` in the FPM pool or Apache config. This removes the controllable limit failure but moves exhaustion handling to the OS. Use a container or cgroup v2 `memory.max` as the availability boundary. Do not use `RLIMIT_AS` or `RLIMIT_DATA`; PHP warns they can trigger the same vulnerable allocation failure.
- Lower `post_max_size` (8M if you do not need uploads, 32M if you do) and `max_input_nesting_level`. Enforce decoded request size, field count, part count, header count, and nesting depth at the proxy, and cover requests with no usable `Content-Length`.
- Set `session.upload_progress.enabled = 0` and restart every worker. On PHP 8.5, also set `fatal_error_backtraces = 0` and restart. Remove invalid or deprecated per-request settings that emit diagnostics before initialization. Fix attacker-reachable fatal errors and execution timeouts.
- Do not rely on `error_reporting`, `display_errors`, or `@` to hide the diagnostic. That hides the symptom, not the state.

For detection, there is no single rule that covers every path. The signals worth watching: unusual multipart requests followed by memory-limit errors or repeated HTTP 500s, unexpectedly large or malformed `PHPSESSID` response cookies, unexplained PHP worker crashes, restarts, or churn, and PHP worker processes spawning shells or downloading tools. Sysdig's Falco rules, Cloudflare's managed rules, and CISA's Sigma rules are starting points. Their absence does not prove you are clean, and some attacks disclose memory without ever running attacker code on the server.

# Open Questions

The November release tells us the October fix was necessary but not sufficient. Three of the new criticals are variants the original patch did not cover, and one became reachable only because of the fix itself. That is a pattern, not an accident. Fixing a bug class in a codebase this central is going to take more than one security release.

The AI economics are the bigger unknown. Wiz is right that the complexity barrier is weaker than it used to be. Calif is right that knowing the target's history is what pointed the models at the right code. The next round of AI-assisted findings will not wait for a Patch the Planet program. The PHP Foundation's own numbers are the tell: 15 CVEs published since July 1 and more than 100 reports that turned out to be invalid, duplicate, or not reproducible. The triage load is growing faster than the team.

The part I keep coming back to is the disclosure mechanics. A leak, a mistaken video, and a distributor breaking embargo six hours early did more to accelerate exploitation than any model did. The AI found the bug. The response process is what attackers used. Until the coordinated disclosure playbook is as mature as the models, every emergency release is going to feel like this one.

# Sources

- [Wiz Research, "PHP2Shell: AI uncovers critical RCE vulnerabilities affecting 70% of the Internet"](https://www.wiz.io/blog/php2shell-php-rce)
- [Calif, "PHP2Shell: A tale of two PHP remote vulnerabilities"](https://calif.io/php2shell/)
- [OpenAI, "Patch the Planet: global response coordination as agents uncover critical vulnerabilities"](https://openai.com/index/coordinated-disclosure-of-critical-vulnerabilities/)
- [The PHP Foundation, "Today's PHP security release, and how we're strengthening PHP security"](https://thephp.foundation/blog/2026/10/21/todays-php-security-release-and-how-were-strengthening-php-security/)
- [php.net, "Security advisory: Critical remote code execution vulnerabilities, update now" (Oct 21, 2026)](https://www.php.net/archive/2026.php#2026-10-21-5)
- [Cloudflare, "Cloudflare deploys protections against php2shell vulnerability"](https://blog.cloudflare.com/php-vulnerabilities-waf-protection/)
- [CISA, "Critical Vulnerabilities in PHP Require Immediate Patching"](https://www.cisa.gov/news-events/alerts/2026/10/21/critical-vulnerabilities-php-require-immediate-patching)
- [Sysdig, "PHP2Shell (CVE-2026-109618, CVE-2026-109619): detecting unauthenticated RCE in PHP core"](https://www.sysdig.com/blog/php2shell-cve-2026-109618-and-cve-2026-109619-detecting-unauthenticated-remote-code-execution-in-php-core)
- [Check Point Research, "PHP2Shell Exploitation on Check Point Gateway"](https://research.checkpoint.com/2026/php2shell-exploitation-on-check-point-gateway/)
- [BleepingComputer, "PHP ships emergency patches for critical PHP2Shell flaws"](https://www.bleepingcomputer.com/news/security/php-ships-emergency-patches-for-critical-php2shell-flaws/)
- [BleepingComputer, "PHP security updates fix 18 flaws, including critical RCE bugs"](https://www.bleepingcomputer.com/news/security/php-security-updates-fix-18-flaws-including-critical-rce-bugs/)
- [The Hacker News, "PHP Fixes 7 Critical Flaws, Including Bugs That Could Allow Remote Code Execution"](https://thehackernews.com/2026/11/php-fixes-7-critical-flaws-including.html)
- [TechCrunch, "PHP Armageddon: OpenAI, Google's Wiz find ancient holes, panicking the internet"](https://techcrunch.com/2026/10/21/php-armageddon-openai-googles-wiz-find-ancient-holes-panicking-the-internet/)
- [Dark Reading, "Critical PHP Flaws Allow Code Execution, But Don't Panic 'PHP2Shell'-Style"](https://www.darkreading.com/application-security/critical-php-flaws-code-execution-panic-php2shell)
- [CERT-EU, "Security advisory 2026-018"](https://www.cert.europa.eu/publications/security-advisories/2026-018/)