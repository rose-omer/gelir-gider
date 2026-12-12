package io.github.roseomer.gelirgider;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Point;
import android.os.Environment;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.File;

/** Fiş fotoğrafındaki yazıyı telefonda okur (ML Kit). Resim cihazdan çıkmaz ve saklanmaz. */
@CapacitorPlugin(name = "FisOku")
public class FisOkuPlugin extends Plugin {

    @PluginMethod
    public void oku(PluginCall call) {
        String veri = call.getString("resim");
        Bitmap resim = null;
        if (veri != null) {
            byte[] bayt = Base64.decode(veri, Base64.DEFAULT);
            resim = BitmapFactory.decodeByteArray(bayt, 0, bayt.length);
        }
        cekimleriSil();
        if (resim == null) {
            call.reject("resim acilamadi");
            return;
        }
        TextRecognizer okuyucu = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        okuyucu
            .process(InputImage.fromBitmap(resim, 0))
            .addOnSuccessListener(metin -> {
                JSArray satirlar = new JSArray();
                for (Text.TextBlock blok : metin.getTextBlocks()) {
                    for (Text.Line satir : blok.getLines()) {
                        Point[] koseler = satir.getCornerPoints();
                        if (koseler == null || koseler.length != 4) continue;
                        JSArray k = new JSArray();
                        for (Point nokta : koseler) {
                            k.put(nokta.x);
                            k.put(nokta.y);
                        }
                        JSObject parca = new JSObject();
                        parca.put("m", satir.getText());
                        parca.put("k", k);
                        satirlar.put(parca);
                    }
                }
                JSObject cevap = new JSObject();
                cevap.put("parcalar", satirlar);
                call.resolve(cevap);
            })
            .addOnFailureListener(e -> call.reject("okunamadi"))
            .addOnCompleteListener(t -> okuyucu.close());
    }

    /** Kamera düğmesinin bıraktığı geçici dosyalar (Capacitor: JPEG_*.jpg). Resim web tarafında okunmuş olur. */
    private void cekimleriSil() {
        File klasor = getContext().getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        File[] dosyalar = klasor == null ? null : klasor.listFiles((d, ad) -> ad.startsWith("JPEG_") && ad.endsWith(".jpg"));
        if (dosyalar == null) return;
        for (File dosya : dosyalar) dosya.delete();
    }
}
