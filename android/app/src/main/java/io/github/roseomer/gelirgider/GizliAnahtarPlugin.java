package io.github.roseomer.gelirgider;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.net.ssl.HttpsURLConnection;

/**
 * Gemini API anahtarı. Android Keystore'da üretilen, dışarı alınamayan AES-256-GCM
 * anahtarıyla şifrelenir; şifreli metin uygulamaya özel SharedPreferences'ta durur
 * (Android yedeğinden hariç). Anahtar WebView'a hiç dönmez: istek buradan gider,
 * WebView yalnız son 4 karakteri (maskeli gösterim için) ve HTTP cevabını görür.
 * Hiçbir yerde loglanmaz; hata mesajları sabittir.
 */
@CapacitorPlugin(name = "GizliAnahtar")
public class GizliAnahtarPlugin extends Plugin {

    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String TAKMA = "gelirgider.gemini.v1";
    /** shared_prefs/gizli_anahtar.xml: res/xml yedek kurallarında hariç tutulur. */
    private static final String DOSYA = "gizli_anahtar";
    private static final String ALAN = "gemini";
    private static final String ADRES = "https://generativelanguage.googleapis.com/v1beta/models/";
    private static final Pattern MODEL = Pattern.compile("^[a-z0-9][a-z0-9.-]{0,62}$");
    /** Yazdırılabilir ASCII, boşluksuz: başlığa satır sonu giremez. */
    private static final Pattern ANAHTAR = Pattern.compile("^[\\x21-\\x7E]{20,512}$");
    private static final int EN_FAZLA_GOVDE = 200_000;
    private static final int EN_FAZLA_CEVAP = 1_000_000;

    private final ExecutorService is = Executors.newSingleThreadExecutor();

    @PluginMethod
    public void durum(PluginCall call) {
        call.resolve(durumNesnesi(oku()));
    }

    @PluginMethod
    public void kaydet(PluginCall call) {
        String anahtar = call.getString("anahtar", "");
        anahtar = anahtar == null ? "" : anahtar.trim();
        if (!ANAHTAR.matcher(anahtar).matches()) {
            call.reject("Anahtar biçimi geçersiz.", "GECERSIZ");
            return;
        }
        try {
            yaz(anahtar);
        } catch (Exception e) {
            call.reject("Anahtar kaydedilemedi.", "DEPO");
            return;
        }
        call.resolve(durumNesnesi(anahtar));
    }

    @PluginMethod
    public void sil(PluginCall call) {
        tercihler().edit().remove(ALAN).commit();
        try {
            KeyStore ks = KeyStore.getInstance(KEYSTORE);
            ks.load(null);
            if (ks.containsAlias(TAKMA)) ks.deleteEntry(TAKMA);
        } catch (Exception ignored) {
            // Şifreli metin silindi; Keystore anahtarı kalsa da tek başına bir şey açmaz.
        }
        call.resolve(durumNesnesi(null));
    }

    /** Gövdeyi sabit adrese POST eder; anahtar x-goog-api-key başlığında, adreste değil. */
    @PluginMethod
    public void gonder(PluginCall call) {
        String model = call.getString("model", "");
        String govde = call.getString("govde", "");
        if (model == null || govde == null || !MODEL.matcher(model).matches() || model.contains("..")
                || govde.isEmpty() || govde.length() > EN_FAZLA_GOVDE) {
            call.reject("İstek geçersiz.", "GECERSIZ");
            return;
        }
        final String anahtar = oku();
        if (anahtar == null) {
            call.reject("Anahtar yok.", "ANAHTAR_YOK");
            return;
        }
        final byte[] veri = govde.getBytes(StandardCharsets.UTF_8);
        final String adres = ADRES + model + ":generateContent";
        is.execute(() -> {
            HttpsURLConnection c = null;
            try {
                c = (HttpsURLConnection) new URL(adres).openConnection();
                c.setRequestMethod("POST");
                c.setConnectTimeout(15_000);
                c.setReadTimeout(45_000);
                c.setInstanceFollowRedirects(false);
                c.setUseCaches(false);
                c.setDoOutput(true);
                c.setFixedLengthStreamingMode(veri.length);
                c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                c.setRequestProperty("x-goog-api-key", anahtar);
                try (OutputStream o = c.getOutputStream()) {
                    o.write(veri);
                }
                int durum = c.getResponseCode();
                InputStream in = durum >= 400 ? c.getErrorStream() : c.getInputStream();
                JSObject r = new JSObject();
                r.put("durum", durum);
                r.put("govde", in == null ? "" : sinirliOku(in));
                call.resolve(r);
            } catch (SocketTimeoutException e) {
                call.reject("Zaman aşımı.", "ZAMAN_ASIMI");
            } catch (Exception e) {
                call.reject("Bağlantı kurulamadı.", "AG");
            } finally {
                if (c != null) c.disconnect();
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        is.shutdownNow();
        super.handleOnDestroy();
    }

    private static JSObject durumNesnesi(String anahtar) {
        JSObject r = new JSObject();
        r.put("var", anahtar != null);
        if (anahtar != null) r.put("son4", anahtar.substring(anahtar.length() - 4));
        return r;
    }

    private SharedPreferences tercihler() {
        return getContext().getSharedPreferences(DOSYA, Context.MODE_PRIVATE);
    }

    private static SecretKey keystoreAnahtari() throws Exception {
        KeyStore ks = KeyStore.getInstance(KEYSTORE);
        ks.load(null);
        if (ks.containsAlias(TAKMA)) return (SecretKey) ks.getKey(TAKMA, null);
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
        kg.init(new KeyGenParameterSpec.Builder(TAKMA, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build());
        return kg.generateKey();
    }

    private void yaz(String anahtar) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, keystoreAnahtari());
        c.updateAAD(TAKMA.getBytes(StandardCharsets.UTF_8));
        byte[] sifreli = c.doFinal(anahtar.getBytes(StandardCharsets.UTF_8));
        String deger = Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(sifreli, Base64.NO_WRAP);
        if (!tercihler().edit().putString(ALAN, deger).commit()) throw new IllegalStateException();
    }

    /** Çözülemezse (Keystore anahtarı yok, veri bozuk) kayıt silinir ve null döner. */
    private String oku() {
        String deger = tercihler().getString(ALAN, null);
        if (deger == null) return null;
        try {
            String[] p = deger.split(":", 2);
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, keystoreAnahtari(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
            c.updateAAD(TAKMA.getBytes(StandardCharsets.UTF_8));
            return new String(c.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (Exception e) {
            tercihler().edit().remove(ALAN).commit();
            return null;
        }
    }

    private static String sinirliOku(InputStream in) throws Exception {
        try (InputStream girdi = in; ByteArrayOutputStream cikti = new ByteArrayOutputStream()) {
            byte[] tampon = new byte[8192];
            int n;
            while ((n = girdi.read(tampon)) != -1) {
                if (cikti.size() + n > EN_FAZLA_CEVAP) throw new IllegalStateException("cevap çok büyük");
                cikti.write(tampon, 0, n);
            }
            return cikti.toString("UTF-8");
        }
    }
}
