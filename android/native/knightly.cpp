// GPL-3.0. Stockfish 19 adapter. All engine calls run on one Java executor.
// Stockfish itself owns its search threads. JNI is never called from those threads.
#include <jni.h>
#include <algorithm>
#include <memory>
#include <sstream>
#include <vector>
#include "attacks.h"
#include "engine.h"
#include "misc.h"
#include "position.h"
#include "uci.h"

namespace {
using namespace Stockfish;
std::unique_ptr<Engine> engine;
int configuredThreads = 0;
std::ostringstream lines;
std::string utf(JNIEnv* env, jstring input) {
    const char* ptr = env->GetStringUTFChars(input, nullptr);
    if (!ptr) return {};
    std::string value(ptr);
    env->ReleaseStringUTFChars(input, ptr);
    return value;
}
void option(const std::string& name, const std::string& value) {
    std::istringstream input("name " + name + " value " + value);
    engine->get_options().setoption(input);
}
void init(const std::string& directory) {
    if (engine) return;
    Attacks::init();
    Position::init();
    engine = std::make_unique<Engine>(std::filesystem::path(directory) / "stockfish");
    engine->set_on_verify_network([](auto) {});
    engine->set_on_iter([](const auto&) {});
    engine->set_on_start([]() {});
    engine->set_on_update_no_moves([](const Engine::InfoShort& i) {
        lines << "info depth 0 score " << UCIEngine::format_score(i.score) << '\n';
    });
    engine->set_on_update_full([](const Engine::InfoFull& i) {
        lines << "info depth " << i.depth << " multipv " << i.multiPV
              << " score " << UCIEngine::format_score(i.score)
              << " nodes " << i.nodes << " pv " << i.pv << '\n';
    });
    engine->set_on_bestmove([](std::string_view move, std::string_view) {
        lines << "bestmove " << move;
    });
    engine->verify_network();
}
} // namespace

extern "C" JNIEXPORT jstring JNICALL
Java_app_knightly_av_review_NativeEngine_search(JNIEnv* env, jclass, jstring directory,
    jstring fen, jstring moves, jint ms, jint depth, jint elo, jint multi, jboolean reset, jint threads) {
    try {
        init(utf(env, directory));
        // Java serializes searches. Rebuild the pool only at a policy transition.
        const int target = std::clamp<int>(threads, 1, 2);
        if (configuredThreads != target) {
            option("Threads", std::to_string(target));
            configuredThreads = target;
        }
        if (reset) engine->search_clear();
        option("MultiPV", std::to_string(std::clamp<int>(multi, 1, 8)));
        const bool limited = elo >= 1320 && elo <= 3190;
        option("UCI_LimitStrength", limited ? "true" : "false");
        if (limited) option("UCI_Elo", std::to_string(elo));
        std::istringstream history(utf(env, moves));
        std::vector<std::string> prefix;
        for (std::string m; history >> m;) prefix.push_back(m);
        const auto start = utf(env, fen);
        if (engine->set_position(start.empty() ? StartFEN : start, prefix)) return nullptr;
        lines.str("");
        lines.clear();
        Search::LimitsType limits;
        limits.startTime = now();
        limits.movetime = std::clamp<int>(ms, 1, 2000);
        limits.depth = std::clamp<int>(depth, 0, 12);
        engine->go(limits);
        engine->wait_for_search_finished();
        return env->NewStringUTF(lines.str().c_str());
    } catch (...) {
        return nullptr;
    }
}
