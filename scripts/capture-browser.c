// Chromium cannot create a user namespace on default Docker installations.
// Confine only its process tree. Playwright communicates over inherited pipes.
#define _GNU_SOURCE
#include <fcntl.h>
#include <linux/landlock.h>
#include <seccomp.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/prctl.h>
#include <sys/socket.h>
#include <sys/syscall.h>
#include <unistd.h>
#include <errno.h>

static void check(int result) {
    if (result < 0) {
        perror("capture isolation");
        exit(1);
    }
}

static void allow(int rules, const char *path, unsigned long long access) {
    int fd = open(path, O_PATH | O_CLOEXEC);
    check(fd);
    struct landlock_path_beneath_attr rule = { .allowed_access = access, .parent_fd = fd };
    check(syscall(SYS_landlock_add_rule, rules, LANDLOCK_RULE_PATH_BENEATH, &rule, 0));
    close(fd);
}

int main(int argc, char **argv) {
    if (getuid() == 0 || argc < 2) return 1;
    check(prctl(PR_SET_NO_NEW_PRIVS, 1, 0, 0, 0));
    int abi = syscall(SYS_landlock_create_ruleset, NULL, 0, LANDLOCK_CREATE_RULESET_VERSION);
    check(abi);
    const unsigned long long read = LANDLOCK_ACCESS_FS_READ_FILE | LANDLOCK_ACCESS_FS_READ_DIR;
    const unsigned long long write = LANDLOCK_ACCESS_FS_WRITE_FILE |
        LANDLOCK_ACCESS_FS_REMOVE_DIR | LANDLOCK_ACCESS_FS_REMOVE_FILE |
        LANDLOCK_ACCESS_FS_MAKE_REG | LANDLOCK_ACCESS_FS_MAKE_DIR |
        LANDLOCK_ACCESS_FS_MAKE_SOCK | LANDLOCK_ACCESS_FS_MAKE_SYM;
    // Landlock ABI 1 covers all file rights through MAKE_SYM. ABI 2 adds
    // REFER and ABI 3 adds TRUNCATE (not in all Bookworm build headers).
    unsigned long long rights = (1ULL << (abi >= 3 ? 15 : abi == 2 ? 14 : 13)) - 1;
    struct landlock_ruleset_attr attr = { .handled_access_fs = rights };
    int rules = syscall(SYS_landlock_create_ruleset, &attr, sizeof(attr), 0);
    check(rules);
    allow(rules, "/usr", read | LANDLOCK_ACCESS_FS_EXECUTE);
    allow(rules, "/etc", read);
    allow(rules, "/sys", read);
    allow(rules, "/proc/self", read);
    allow(rules, "/proc", LANDLOCK_ACCESS_FS_READ_DIR);
    allow(rules, "/proc/cpuinfo", LANDLOCK_ACCESS_FS_READ_FILE);
    allow(rules, "/proc/sys", read);
    allow(rules, "/var/cache/fontconfig", read);
    allow(rules, "/dev", read | LANDLOCK_ACCESS_FS_WRITE_FILE);
    allow(rules, "/tmp", read | write | (rights & (1ULL << 14)));
    check(syscall(SYS_landlock_restrict_self, rules, 0));
    close(rules);

    scmp_filter_ctx filter = seccomp_init(SCMP_ACT_ALLOW);
    if (!filter) return 1;
    check(seccomp_rule_add(filter, SCMP_ACT_ERRNO(EPERM), SCMP_SYS(socket), 1,
                           SCMP_A0(SCMP_CMP_NE, AF_UNIX)));
    check(seccomp_load(filter));
    seccomp_release(filter);
    check(chdir("/tmp"));
    setenv("HOME", "/tmp", 1);
    argv[0] = "/usr/lib/chromium/chromium";
    execv(argv[0], argv);
    perror("capture browser");
    return 1;
}
