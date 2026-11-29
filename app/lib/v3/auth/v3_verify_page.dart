// v3 Check your email: sign-up is confirmed by tapping the link in the
// email, the same as v2 (Ken, 2026-11-12). The 6-digit code version is
// parked until the email templates carry a code.
//
// Signs in by itself once the link is tapped (Ken 2026-11-29): it retries
// with the password held in memory when the app comes back to the front
// and every few seconds for a while. If the app was closed meanwhile
// nothing is held, and Go to sign in opens Sign in with the email filled.
import 'dart:async';

import 'package:flutter/material.dart';

import '/flutter_flow/flutter_flow_util.dart';
import '/index.dart';
import '../v3_theme.dart';
import 'v3_auth_service.dart';
import 'v3_auth_widgets.dart';

class V3VerifyPage extends StatefulWidget {
  const V3VerifyPage(
      {super.key, required this.email, this.first = '', this.last = ''});
  final String email;
  final String first;
  final String last;

  static String routeName = 'VerifyEmail';
  static String routePath = 'verifyEmail';

  @override
  State<V3VerifyPage> createState() => _V3VerifyPageState();
}

class _V3VerifyPageState extends State<V3VerifyPage>
    with WidgetsBindingObserver {
  String? _error;
  String? _notice;
  Timer? _poll;
  bool _trying = false;
  bool _done = false;
  int _tries = 0;

  bool get _canAuto => V3AuthService.holdsNewAccount(widget.email) && !_done;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    if (_canAuto) {
      // Every 5s for 3 minutes, then every 20s up to 15 minutes; coming
      // back to the app always tries straight away.
      _poll = Timer.periodic(const Duration(seconds: 5), (t) {
        _tries++;
        if (_tries > 36 + 36) {
          t.cancel();
        } else if (_tries <= 36 || _tries % 4 == 0) {
          _tryAuto();
        }
      });
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _poll?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _tryAuto();
  }

  Future<void> _tryAuto() async {
    if (_trying || !_canAuto || !mounted) return;
    _trying = true;
    GoRouter.of(context).prepareAuthEvent();
    final ok = await V3AuthService.trySignInNewAccount(widget.email);
    _trying = false;
    if (!ok || !mounted || _done) return;
    _done = true;
    _poll?.cancel();
    context.goNamedAuth(V3HomePage.routeName, context.mounted);
  }

  void _goToSignIn() => context.goNamed(V3SignInPage.routeName,
      queryParameters: {if (widget.email.isNotEmpty) 'email': widget.email});

  Future<void> _resend() async {
    final err = await V3AuthService.resendSignUpCode(widget.email);
    if (!mounted) return;
    setState(() {
      _error = err;
      _notice = err == null ? 'A new email is on its way.' : null;
    });
  }

  @override
  Widget build(BuildContext context) {
    return V3AuthScaffold(
      children: [
        V3AuthTitle('Check your email',
            subtitle: Text.rich(TextSpan(children: [
              const TextSpan(text: 'We sent a link to '),
              TextSpan(
                  text: widget.email,
                  style: V3.inter(16, weight: FontWeight.w700, height: 1.4)),
              TextSpan(
                  text: _canAuto
                      ? '. Tap it to confirm your account.'
                      : '. Tap it to confirm your account, then come back here and sign in.'),
            ]))),
        if (_canAuto) const _Waiting(),
        Text(
          "Can't see it? Check your spam or junk folder.",
          style: V3.inter(15, color: V3.muted, height: 1.4),
        ),
        const SizedBox(height: 20),
        V3ErrorText(_error),
        if (_notice != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 14),
            child: Text(_notice!,
                style: V3.inter(15, color: V3.green, weight: FontWeight.w500)),
          ),
        if (!_canAuto) ...[
          V3PrimaryButton(label: 'Go to sign in', onPressed: _goToSignIn),
          const SizedBox(height: 10),
        ],
        Center(child: V3ResendButton(onResend: _resend, label: 'Resend email')),
        if (_canAuto)
          Center(
            child: TextButton(
              onPressed: _goToSignIn,
              child: Text('Sign in instead',
                  style: V3.inter(14.5, color: V3.muted)),
            ),
          ),
        const SizedBox(height: 6),
        Center(
          child: Text.rich(TextSpan(
            style: V3.inter(14.5, color: V3.muted),
            children: [
              const TextSpan(text: 'Wrong address? '),
              WidgetSpan(
                alignment: PlaceholderAlignment.baseline,
                baseline: TextBaseline.alphabetic,
                child: GestureDetector(
                  onTap: () => context.safePop(),
                  child: Text('Change email',
                      style: V3.inter(14.5, color: V3.text).copyWith(
                          decoration: TextDecoration.underline,
                          decorationColor: V3.text)),
                ),
              ),
            ],
          )),
        ),
      ],
    );
  }
}

class _Waiting extends StatelessWidget {
  const _Waiting();
  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 20),
        padding: const EdgeInsets.fromLTRB(18, 24, 18, 20),
        decoration: BoxDecoration(
            color: V3.card, borderRadius: BorderRadius.circular(14)),
        child: Column(children: [
          const SizedBox(
              width: 36,
              height: 36,
              child:
                  CircularProgressIndicator(strokeWidth: 3.5, color: V3.green)),
          const SizedBox(height: 16),
          Text('Waiting for you to tap the link',
              textAlign: TextAlign.center,
              style: V3.inter(16, weight: FontWeight.w600)),
          const SizedBox(height: 6),
          Text(
              "Come back here afterwards and we'll sign you in straight "
              'away. No need to type your password again.',
              textAlign: TextAlign.center,
              style: V3.inter(14.5, color: V3.muted, height: 1.45)),
        ]),
      );
}
