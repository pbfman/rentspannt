package rentspannt.pbfman.de;

import android.content.res.Configuration;
import android.graphics.Color;
import android.view.View;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Farbe hinter Statusleiste und Navigationsleiste. Mit älteren WebViews (vor 140) reicht die Seite nicht bis dorthin, dann schaut das
// Fenster heraus. SystemBars färbt es immer wie das Gerät: Bei dunkler App auf hellem Gerät stand die Uhr weiß auf weiß.
@CapacitorPlugin(name = "Fenster")
public class FensterPlugin extends Plugin {

    private Integer farbe;

    @PluginMethod
    public void faerbe(PluginCall call) {
        farbe = Color.parseColor(call.getString("farbe", "#ffffff"));
        getBridge()
            .executeOnMainThread(() -> {
                setze();
                call.resolve();
            });
    }

    // SystemBars färbt nach dem Drehen neu, deshalb danach noch einmal
    @Override
    protected void handleOnConfigurationChanged(Configuration neu) {
        super.handleOnConfigurationChanged(neu);
        fenster().post(() -> fenster().post(this::setze));
    }

    private View fenster() {
        return getActivity().getWindow().getDecorView();
    }

    private void setze() {
        if (farbe != null) fenster().setBackgroundColor(farbe);
    }
}
