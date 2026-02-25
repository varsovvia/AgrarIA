"""Chat: Ollama (Llama etc.) or local HF via LangChain first; fallback to OpenAI if OPENAI_API_KEY set."""
from __future__ import annotations

import logging
import os
from typing import List, Tuple

logger = logging.getLogger(__name__)

# Guardrails: concise, helpful, farming/admin focused
SYSTEM_PROMPT = (
    "You are a helpful assistant for farmers and admins. "
    "Answer briefly and stay on topic: forms, documents, drone results, and farm management."
)


def get_reply(
    role: str,
    user: str,
    messages: List[dict],
    context: str | None = None,
) -> Tuple[str, str, str | None]:
    """Return (reply_text, model_used, diagnostics). diagnostics is set when all backends fail."""
    context_line = ""
    if context and context.strip():
        context_line = f"\nContext: {context.strip()}"

    diagnostics: List[str] = []

    # 1) Ollama (Llama, Mistral, etc.): set OLLAMA_MODEL=e.g. llama3.2, mistral
    ollama_model = os.environ.get("OLLAMA_MODEL", "").strip()
    if ollama_model:
        reply, err = _try_ollama_reply(messages, context_line, ollama_model)
        if reply is not None:
            return reply, "ollama", None
        diagnostics.append(f"Ollama (OLLAMA_MODEL={ollama_model}): {err or 'failed'}")
        logger.warning("Chat Ollama failed: %s", err)
    else:
        diagnostics.append("Ollama: OLLAMA_MODEL not set")

    # 2) Local HuggingFace (MODEL_ID env)
    model_id = os.environ.get("MODEL_ID", "").strip() or "gpt2"
    reply, err = _try_hf_reply(messages, context_line, model_id)
    if reply is not None:
        return reply, "local", None
    diagnostics.append(f"HuggingFace (MODEL_ID={model_id}): {err or 'failed'}")
    logger.warning("Chat HuggingFace failed: %s", err)

    # 3) OpenAI if key present
    openai_key = os.environ.get("OPENAI_API_KEY", "").strip()
    if openai_key:
        reply, err = _try_openai_reply(messages, context_line)
        if reply is not None:
            return reply, "openai", None
        diagnostics.append(f"OpenAI: {err or 'failed'}")
        logger.warning("Chat OpenAI failed: %s", err)
    else:
        diagnostics.append("OpenAI: OPENAI_API_KEY not set")

    diag_str = " | ".join(diagnostics)
    logger.warning("Chat: no backend available. %s", diag_str)
    return (
        "Sorry, I couldn't process that. Set OLLAMA_MODEL (e.g. llama3.2) for local Ollama, "
        "MODEL_ID for HuggingFace, or OPENAI_API_KEY for cloud.",
        "none",
        diag_str,
    )


def _try_ollama_reply(
    messages: List[dict],
    context_line: str,
    model: str,
    use_custom_system: bool = False,
) -> Tuple[str | None, str | None]:
    """Try Ollama. Returns (reply, error_message)."""
    try:
        from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

        try:
            from langchain_ollama import ChatOllama
        except ImportError:
            from langchain_community.chat_models import ChatOllama

        system_content = context_line if use_custom_system else (SYSTEM_PROMPT + context_line)
        lc_messages: List = [SystemMessage(content=system_content)]
        for m in messages[-20:]:
            if m.get("role") == "user":
                lc_messages.append(HumanMessage(content=m.get("content", "")))
            else:
                lc_messages.append(AIMessage(content=m.get("content", "")))

        llm = ChatOllama(model=model, temperature=0.7, num_predict=300)
        response = llm.invoke(lc_messages)
        text = getattr(response, "content", None) or ""
        return ((text.strip() or "No response.") if text else None, None)
    except Exception as e:
        err = _short_error(e)
        return None, err


def _try_hf_reply(
    messages: List[dict],
    context_line: str,
    model_id: str,
    use_custom_system: bool = False,
) -> Tuple[str | None, str | None]:
    """Try HuggingFace. Returns (reply, error_message)."""
    try:
        from langchain_community.llms import HuggingFacePipeline
        from transformers import pipeline

        pipe = pipeline(
            "text-generation",
            model=model_id,
            max_new_tokens=150,
        )
        llm = HuggingFacePipeline(pipeline=pipe)
        prompt = (context_line + "\n\n" + "\n".join(f"User: {m.get('content','')}" for m in messages if m.get("role")=="user") + "\nAssistant:") if use_custom_system else _messages_to_prompt(messages, context_line)
        reply = llm.invoke(prompt)
        if reply and isinstance(reply, str):
            out = reply.strip().split("\n")[0].strip()[:500]
            return out or "No response.", None
        return "No response.", None
    except Exception as e:
        return None, _short_error(e)


def _short_error(e: Exception) -> str:
    """One-line error for diagnostics; add fix hints for known issues."""
    msg = str(e).strip() or type(e).__name__
    if "numpy.dtype size changed" in msg or "binary incompatibility" in msg.lower():
        return (
            "NumPy binary incompatibility. Fix: pip install --upgrade numpy "
            "then pip install --force-reinstall transformers"
        )
    if len(msg) > 120:
        msg = msg[:117] + "..."
    return msg.replace("\n", " ")


def _try_openai_reply(messages: List[dict], context_line: str, use_custom_system: bool = False) -> Tuple[str | None, str | None]:
    """Try OpenAI. Returns (reply, error_message)."""
    try:
        from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
        from langchain_openai import ChatOpenAI

        system_content = context_line if use_custom_system else (SYSTEM_PROMPT + context_line)
        lc_messages: List = [SystemMessage(content=system_content)]
        for m in messages[-20:]:
            if m.get("role") == "user":
                lc_messages.append(HumanMessage(content=m.get("content", "")))
            else:
                lc_messages.append(AIMessage(content=m.get("content", "")))

        llm = ChatOpenAI(model="gpt-3.5-turbo", max_tokens=300, temperature=0.7)
        response = llm.invoke(lc_messages)
        text = getattr(response, "content", None) or ""
        return text.strip() or "No response.", None
    except ImportError:
        return _openai_direct_reply(messages, context_line, use_custom_system)
    except Exception as e:
        return None, _short_error(e)


def _openai_direct_reply(
    messages: List[dict],
    context_line: str,
    use_custom_system: bool = False,
) -> Tuple[str | None, str | None]:
    """Fallback using OpenAI SDK. Returns (reply, error_message)."""
    try:
        from openai import OpenAI

        client = OpenAI()
        system_content = context_line if use_custom_system else (SYSTEM_PROMPT + context_line)
        api_messages = [{"role": "system", "content": system_content}]
        for m in messages[-20:]:
            api_messages.append({"role": m["role"], "content": m.get("content", "")})
        r = client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=api_messages,
            max_tokens=300,
        )
        text = (r.choices[0].message.content or "").strip()
        return text or "No response.", None
    except Exception as e:
        return None, _short_error(e)


def invoke_llm_for_advice(system_prompt: str, user_content: str, skip_hf: bool = True) -> str | None:
    """Single-turn LLM call with custom system prompt. Returns reply or None if all backends fail.
    skip_hf=True avoids slow HuggingFace model load for incident advice (use Ollama/OpenAI only)."""
    messages = [{"role": "user", "content": user_content}]
    ollama_model = os.environ.get("OLLAMA_MODEL", "").strip()
    if ollama_model:
        reply, _ = _try_ollama_reply(messages, system_prompt, ollama_model, use_custom_system=True)
        if reply:
            return reply
    if not skip_hf:
        model_id = os.environ.get("MODEL_ID", "").strip() or "gpt2"
        reply, _ = _try_hf_reply(messages, system_prompt, model_id, use_custom_system=True)
        if reply:
            return reply
    if os.environ.get("OPENAI_API_KEY", "").strip():
        reply, _ = _try_openai_reply(messages, system_prompt, use_custom_system=True)
        if reply:
            return reply
    return None


def _messages_to_prompt(messages: List[dict], context_line: str) -> str:
    """Format conversation for local model (single string)."""
    parts = [SYSTEM_PROMPT + context_line, ""]
    for m in messages[-10:]:
        r = m.get("role", "user")
        c = m.get("content", "")
        if r == "user":
            parts.append(f"User: {c}")
        else:
            parts.append(f"Assistant: {c}")
    parts.append("Assistant:")
    return "\n".join(parts)
