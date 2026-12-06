//! UI Automation's button provider for one native taskbar widget.

use std::sync::{Arc, Mutex, MutexGuard};

use windows::core::{implement, ComObject, Error, IUnknown, IUnknownImpl, Result, HRESULT};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::Variant::VARIANT;
use windows::Win32::UI::Accessibility::{
    IInvokeProvider, IInvokeProvider_Impl, IRawElementProviderSimple,
    IRawElementProviderSimple_Impl, ProviderOptions, ProviderOptions_ServerSideProvider,
    UIA_ButtonControlTypeId, UIA_ControlTypePropertyId, UIA_HelpTextPropertyId,
    UIA_InvokePatternId, UIA_IsContentElementPropertyId, UIA_IsControlElementPropertyId,
    UIA_IsEnabledPropertyId, UIA_NamePropertyId, UiaDisconnectProvider, UiaHostProviderFromHwnd,
    UiaReturnRawElementProvider, UIA_E_ELEMENTNOTAVAILABLE, UIA_PATTERN_ID, UIA_PROPERTY_ID,
};
use windows::Win32::UI::WindowsAndMessaging::{IsWindowVisible, PostMessageW, WM_APP};

pub const RESTORE_MESSAGE: u32 = WM_APP + 1;
const RESTORE_LABEL: &str = "Abrir Marrow";

struct Data {
    hwnd: isize,
    name: String,
}

type Shared = Arc<Mutex<Data>>;

pub struct Accessibility {
    data: Shared,
    provider: IRawElementProviderSimple,
}

impl Accessibility {
    pub fn new(hwnd: HWND, name: String) -> Self {
        let data = Arc::new(Mutex::new(Data {
            hwnd: hwnd.0 as isize,
            name,
        }));
        let provider = ComObject::new(WidgetProvider { data: data.clone() }).to_interface();
        Self { data, provider }
    }

    pub fn set_name(&self, name: String) {
        if let Ok(mut data) = self.data.lock() {
            data.name = name;
        }
    }

    pub fn respond(&self, hwnd: HWND, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        unsafe { UiaReturnRawElementProvider(hwnd, wparam, lparam, &self.provider) }
    }

    pub fn disconnect(&self, hwnd: HWND) {
        if let Ok(mut data) = self.data.lock() {
            data.hwnd = 0;
        }
        unsafe {
            let _ = UiaDisconnectProvider(&self.provider);
            UiaReturnRawElementProvider(hwnd, WPARAM(0), LPARAM(0), None);
        }
    }
}

#[implement(IRawElementProviderSimple, IInvokeProvider)]
struct WidgetProvider {
    data: Shared,
}

impl WidgetProvider {
    fn data(&self) -> Result<MutexGuard<'_, Data>> {
        let data = self.data.lock().map_err(|_| element_unavailable())?;
        if data.hwnd == 0 {
            return Err(element_unavailable());
        }
        Ok(data)
    }
}

impl IRawElementProviderSimple_Impl for WidgetProvider_Impl {
    fn ProviderOptions(&self) -> Result<ProviderOptions> {
        Ok(ProviderOptions_ServerSideProvider)
    }

    fn GetPatternProvider(&self, pattern: UIA_PATTERN_ID) -> Result<IUnknown> {
        if pattern == UIA_InvokePatternId {
            return Ok(self.to_interface::<IInvokeProvider>().into());
        }
        Err(Error::from_hresult(windows::Win32::Foundation::E_NOTIMPL))
    }

    #[allow(non_upper_case_globals)] // Preserve the Windows SDK constant names.
    fn GetPropertyValue(&self, property: UIA_PROPERTY_ID) -> Result<VARIANT> {
        let data = self.data()?;
        Ok(match property {
            UIA_NamePropertyId => VARIANT::from(data.name.as_str()),
            UIA_HelpTextPropertyId => VARIANT::from(RESTORE_LABEL),
            UIA_ControlTypePropertyId => VARIANT::from(UIA_ButtonControlTypeId.0),
            UIA_IsControlElementPropertyId
            | UIA_IsContentElementPropertyId
            | UIA_IsEnabledPropertyId => VARIANT::from(true),
            _ => VARIANT::default(),
        })
    }

    fn HostRawElementProvider(&self) -> Result<IRawElementProviderSimple> {
        let hwnd = HWND(self.data()?.hwnd as _);
        unsafe { UiaHostProviderFromHwnd(hwnd) }
    }
}

impl IInvokeProvider_Impl for WidgetProvider_Impl {
    fn Invoke(&self) -> Result<()> {
        let data = self.data()?;
        let hwnd = HWND(data.hwnd as _);
        unsafe {
            if !IsWindowVisible(hwnd).as_bool() {
                return Err(element_unavailable());
            }
            PostMessageW(Some(hwnd), RESTORE_MESSAGE, WPARAM(0), LPARAM(0))
        }
    }
}

fn element_unavailable() -> Error {
    Error::from_hresult(HRESULT(UIA_E_ELEMENTNOTAVAILABLE as i32))
}

#[cfg(test)]
mod tests {
    use super::*;
    use windows::core::{Interface, BSTR};

    #[test]
    fn provider_exposes_live_text_and_the_restore_invocation() {
        let access = Accessibility::new(HWND(1 as _), "PRONTO".into());
        let read_name = || unsafe {
            let name = access
                .provider
                .GetPropertyValue(UIA_NamePropertyId)
                .unwrap();
            BSTR::try_from(&name).unwrap().to_string()
        };
        assert_eq!(read_name(), "PRONTO");
        access.set_name("EM PAUSA. Revisar capítulo. Tempo em pausa: 01:20".into());
        assert_eq!(
            read_name(),
            "EM PAUSA. Revisar capítulo. Tempo em pausa: 01:20"
        );
        unsafe {
            let help = access
                .provider
                .GetPropertyValue(UIA_HelpTextPropertyId)
                .unwrap();
            assert_eq!(BSTR::try_from(&help).unwrap().to_string(), "Abrir Marrow");
            let invoke = access
                .provider
                .GetPatternProvider(UIA_InvokePatternId)
                .unwrap();
            assert!(invoke.cast::<IInvokeProvider>().is_ok());
        }
    }
}
